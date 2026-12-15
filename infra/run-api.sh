#!/bin/bash
# Runs ON THE API SERVER, sent there by deploy-app.sh through Systems Manager (so no
# SSH is needed). Starts the image named in SSM, after running database migrations.
# STACK_NAME and AWS_REGION are set by deploy-app.sh before this script runs.
set -euo pipefail

param() { aws ssm get-parameter --region "$AWS_REGION" --name "/$STACK_NAME/$1" --with-decryption --query Parameter.Value --output text; }

image="$(param api-image)"
db_host="$(param db-host)"
db_password="$(param db-password)"

# Log in to the private registry and download the new image.
registry="${image%%/*}"
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$registry"
docker pull "$image"

# RDS only accepts encrypted connections. The API's driver checks the database's
# certificate against AWS's CA bundle in the image (verify-full). Prisma's migration
# engine names its options differently, so it gets its own URL.
ca=/app/certs/rds-global-bundle.pem
base="postgresql://finance:${db_password}@${db_host}:5432/finance_tracker"

# Secrets go into files only root can read (never into a command line, which other
# processes can see), and are deleted once the containers have them.
umask 077
env_dir="$(mktemp -d)"
trap 'rm -rf "$env_dir"' EXIT
printf 'DATABASE_URL=%s\n' "${base}?sslmode=require&sslcert=${ca}" > "$env_dir/migrate.env"
{
  echo "NODE_ENV=production"
  echo "PORT=4000"
  echo "DATABASE_URL=${base}?sslmode=verify-full&sslrootcert=${ca}"
  echo "JWT_SECRET=$(param jwt-secret)"
  echo "GEMINI_API_KEY=$(param gemini-api-key)"
  echo "GEMINI_MODEL=$(param gemini-model)"
  echo "CLIENT_ORIGIN=$(param client-origin)"
  echo "LOG_LEVEL=info"
} > "$env_dir/api.env"

# 1. Migrations, before the new code starts. If they fail, the old version keeps running.
docker run --rm --env-file "$env_dir/migrate.env" "$image" ./node_modules/.bin/prisma migrate deploy

# 2. Swap the running container for the new one (a few seconds of downtime).
docker rm -f api >/dev/null 2>&1 || true
docker run -d --name api --restart unless-stopped -p 80:4000 \
  --env-file "$env_dir/api.env" \
  --log-driver awslogs \
  --log-opt awslogs-region="$AWS_REGION" \
  --log-opt awslogs-group="/$STACK_NAME/api" \
  --log-opt awslogs-stream=api \
  "$image"

# 3. Wait until it answers its health check (which also checks the database).
for attempt in $(seq 1 30); do
  if curl -fsS http://localhost/health; then
    echo
    echo "API is up: $image"
    docker image prune -af >/dev/null  # remove old versions to free disk space
    exit 0
  fi
  sleep 2
done
echo "API did not become healthy. Last log lines:" >&2
docker logs --tail 50 api >&2 || true
exit 1
