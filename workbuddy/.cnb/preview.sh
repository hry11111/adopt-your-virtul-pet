#!/usr/bin/env bash
set -euo pipefail
exec docker run -d --rm --network host -e PORT=8686 -e CNB_API_ENDPOINT -e CNB_REPO_SLUG -e CNB_TOKEN -e MODEL_ID=deepseek-v4.1-flash docker.cnb.cool/wblxr408/workbuddy-cat:latest
