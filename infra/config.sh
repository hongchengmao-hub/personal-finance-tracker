# Shared settings for the deploy scripts (sourced, not run). Override any of them with
# an environment variable, e.g. AWS_PROFILE=other ./infra/deploy-app.sh
STACK_NAME="${STACK_NAME:-finance-tracker}"
# Git Bash on Windows rewrites arguments that look like Unix paths (e.g. the parameter
# name /finance-tracker/db-password) into Windows paths before calling aws.exe. Turn
# that off; it has no effect on macOS or Linux.
export MSYS_NO_PATHCONV=1
# Let the AWS CLI print non-ASCII output (e.g. Prisma's box-drawing characters) on a
# Windows console instead of failing with a 'charmap' error.
export AWS_CLI_OUTPUT_ENCODING=utf-8
export AWS_REGION="${AWS_REGION:-us-east-2}"
export AWS_PROFILE="${AWS_PROFILE:-finance-tracker}"

# Reads one output (e.g. SiteUrl) of the CloudFormation stack.
stack_output() {
  aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
