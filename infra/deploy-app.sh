#!/usr/bin/env bash
# Ships the current code: builds the API image and the React app, then updates AWS.
#   ./infra/deploy-app.sh           API and web
#   ./infra/deploy-app.sh api       only the API
#   ./infra/deploy-app.sh web       only the React app
set -euo pipefail
cd "$(dirname "$0")"
source ./config.sh
target="${1:-all}"

deploy_api() {
  local repo tag image instance_id command_id
  repo="$(stack_output ApiRepositoryUri)"
  # Tag images with the git commit, so every running version traces back to its code.
  tag="$(git rev-parse --short HEAD)"
  if [ -n "$(git status --porcelain -- ../server)" ]; then
    tag="$tag-dirty-$(date +%s)"  # uncommitted changes: never reuse a commit's tag
  fi
  image="$repo:$tag"

  echo "==> Building $image"
  docker build --platform linux/amd64 -t "$image" ../server
  # Log in and push with a throwaway Docker config. Docker Desktop on Windows fails to
  # save ECR's long login token in the Windows credential store ("The stub received bad
  # data"). Docker uses any credential helper it finds next to itself on the PATH, so the
  # push runs docker by its full path with a PATH that leaves that folder out; the token
  # (valid 12 hours) then goes in a temp file that is deleted right after.
  local docker_bin docker_config token
  docker_bin="$(command -v docker.exe || command -v docker)"
  docker_config="$(mktemp -d)"
  echo '{}' > "$docker_config/config.json"
  token="$(aws ecr get-login-password)"
  (
    # Windows' docker.exe needs a Windows-style path (cygpath exists only in Git Bash).
    export DOCKER_CONFIG="$(cygpath -w "$docker_config" 2>/dev/null || echo "$docker_config")"
    export PATH=/usr/bin:/bin
    "$docker_bin" login --username AWS --password-stdin "${repo%%/*}" <<<"$token"
    "$docker_bin" push "$image"
  )
  rm -rf "$docker_config"

  # Record which image should run; run-api.sh reads it. Rolling back = point this at
  # an older tag and run run-api.sh again.
  aws ssm put-parameter --name "/$STACK_NAME/api-image" --type String --overwrite --value "$image" >/dev/null

  echo "==> Starting it on the server (through Systems Manager)"
  instance_id="$(stack_output ApiInstanceId)"
  # Send run-api.sh as the command, with the two settings it needs in front. It goes
  # through a JSON file because the script is too long and quote-heavy for an argument.
  local params_file=.run-api-params.json
  STACK_NAME="$STACK_NAME" node -e '
    const fs = require("fs");
    const script = fs.readFileSync("run-api.sh", "utf8");
    const header = `export STACK_NAME=${process.env.STACK_NAME} AWS_REGION=${process.env.AWS_REGION}\n`;
    fs.writeFileSync(process.argv[1], JSON.stringify({ commands: [header + script] }));
  ' "$params_file"
  command_id="$(aws ssm send-command --instance-ids "$instance_id" \
    --document-name AWS-RunShellScript --comment "deploy $tag" \
    --parameters "file://$params_file" --query Command.CommandId --output text)"
  rm -f "$params_file"

  # Wait for it to finish, then show what it printed.
  aws ssm wait command-executed --command-id "$command_id" --instance-id "$instance_id" || true
  aws ssm get-command-invocation --command-id "$command_id" --instance-id "$instance_id" \
    --query '[Status,StandardOutputContent,StandardErrorContent]' --output text | tail -20
  status="$(aws ssm get-command-invocation --command-id "$command_id" --instance-id "$instance_id" --query Status --output text)"
  [ "$status" = "Success" ] || { echo "API deploy failed ($status)" >&2; exit 1; }
}

deploy_web() {
  local bucket distribution_id
  bucket="$(stack_output WebBucketName)"
  distribution_id="$(stack_output DistributionId)"

  echo "==> Building the React app"
  (cd ../client && npm run build)

  echo "==> Uploading to s3://$bucket"
  # Hashed files (assets/index-3f9a.js) never change, so browsers may cache them for a
  # year. index.html must always be checked, so new deploys show up straight away.
  aws s3 sync ../client/dist "s3://$bucket" --delete --exclude index.html \
    --cache-control "public,max-age=31536000,immutable"
  aws s3 cp ../client/dist/index.html "s3://$bucket/index.html" \
    --cache-control "no-cache"
  # Clear CloudFront's copy of index.html too.
  aws cloudfront create-invalidation --distribution-id "$distribution_id" \
    --paths /index.html >/dev/null
}

case "$target" in
  api) deploy_api ;;
  web) deploy_web ;;
  all) deploy_api; deploy_web ;;
  *) echo "Usage: $0 [api|web|all]" >&2; exit 1 ;;
esac

site_url="$(stack_output SiteUrl)"
echo "==> Done: $site_url"
# A quick check through CloudFront: not logged in, so the API should answer 401.
# (The status code is read from the end of the output: Windows' curl.exe can't write
# to /dev/null.)
status_code="$(curl -s -w '%{http_code}' "$site_url/api/auth/me" | tail -c 3)"
echo "GET /api/auth/me -> $status_code (401 expected)"
