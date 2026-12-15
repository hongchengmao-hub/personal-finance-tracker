#!/usr/bin/env bash
# Creates or updates the AWS resources in template.yml.
#   ./infra/deploy-stack.sh                  no alert emails
#   ALERT_EMAIL=you@example.com ./infra/deploy-stack.sh
#
# `cloudformation deploy` builds a change set (a preview of what will change) and
# applies it. Running it again with no changes does nothing.
set -euo pipefail
cd "$(dirname "$0")"
source ./config.sh

# The account's default VPC and its subnets (RDS needs subnets in two zones).
vpc_id="$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)"
subnet_ids="$(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$vpc_id" --query 'Subnets[].SubnetId' --output text | tr '\t' ',')"
# CloudFront's addresses, so the API only accepts traffic from CloudFront.
prefix_list_id="$(aws ec2 describe-managed-prefix-lists \
  --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing \
  --query 'PrefixLists[0].PrefixListId' --output text)"

echo "Deploying stack $STACK_NAME to $AWS_REGION (VPC $vpc_id). The first run takes ~15 minutes."
aws cloudformation deploy \
  --stack-name "$STACK_NAME" \
  --template-file template.yml \
  --capabilities CAPABILITY_IAM \
  --no-fail-on-empty-changeset \
  --parameter-overrides \
    "VpcId=$vpc_id" \
    "SubnetIds=$subnet_ids" \
    "CloudFrontPrefixListId=$prefix_list_id" \
    "AlertEmail=${ALERT_EMAIL:-}"

aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
  --query 'Stacks[0].Outputs[].[OutputKey,OutputValue]' --output table
