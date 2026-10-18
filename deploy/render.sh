#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
target="${1:-deploy/k8s}"
names=(IMAGE_PREFIX IMAGE_TAG API_HOST WEB_ORIGIN ACCESS_MODE PUBLISH_DOMAIN S3_ENDPOINT S3_BUCKET BACKUP_BUCKET STATIC_IP_NAME GCP_PROJECT GKE_CLUSTER GKE_LOCATION SECRETS_SERVICE_ACCOUNT)

manifests="$(kubectl kustomize "$target")"
for name in "${names[@]}"; do
  [[ "$manifests" == *"\${$name}"* ]] || continue
  [[ -n "${!name:-}" ]] || { echo "set $name before deploying" >&2; exit 1; }
  manifests="${manifests//"\${$name}"/"${!name}"}"
done
printf '%s\n' "$manifests"
