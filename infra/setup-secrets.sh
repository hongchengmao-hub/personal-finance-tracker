#!/usr/bin/env bash
# Run once, before the first deploy-stack.sh. Stores the app's secrets as encrypted
# SSM parameters (SecureString). The template and the server read them by name, so
# they never appear in git, in the template, or in the CloudFormation console.
#
# Existing parameters are left alone: changing the database password here after the
# database exists would lock the API out of it.
set -euo pipefail
cd "$(dirname "$0")"
source ./config.sh

put_secret() {
  local name="/$STACK_NAME/$1"
  if aws ssm get-parameter --name "$name" >/dev/null 2>&1; then
    echo "exists:  $name (left unchanged)"
  else
    aws ssm put-parameter --name "$name" --type SecureString --value "$2" >/dev/null
    echo "created: $name"
  fi
}

# Random hex only, so the password can go into a connection URL without escaping.
put_secret db-password "$(openssl rand -hex 24)"
put_secret jwt-secret "$(openssl rand -base64 48)"

# The Gemini key you already use locally, read from server/.env (never printed).
gemini_key="$(grep -E '^GEMINI_API_KEY=' ../server/.env | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')"
if [ -z "$gemini_key" ]; then
  echo "GEMINI_API_KEY not found in server/.env" >&2
  exit 1
fi
put_secret gemini-api-key "$gemini_key"

# Not secrets, but settings the server reads at startup.
aws ssm put-parameter --name "/$STACK_NAME/gemini-model" --type String --overwrite \
  --value "$(grep -E '^GEMINI_MODEL=' ../server/.env | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')" >/dev/null
echo "updated: /$STACK_NAME/gemini-model"
