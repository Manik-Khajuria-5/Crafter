#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
kube=(kubectl --namespace crafter)

apply() {
  local manifests
  manifests="$(deploy/render.sh "$1")"
  kubectl apply -f - <<<"$manifests"
}

apply deploy/k8s/setup
"${kube[@]}" wait --for=condition=Ready externalsecret/api-secrets externalsecret/worker-secrets --timeout=120s

"${kube[@]}" delete job migrate --ignore-not-found
apply deploy/k8s/migrate
if ! "${kube[@]}" wait --for=condition=Complete job/migrate --timeout=600s; then
  "${kube[@]}" logs job/migrate --tail=50 || true
  echo "the migration did not finish, nothing else was changed" >&2
  exit 1
fi

apply deploy/k8s
for name in api worker; do
  if ! "${kube[@]}" rollout status "deployment/$name" --timeout=900s; then
    "${kube[@]}" logs "deployment/$name" --tail=50 || true
    "${kube[@]}" rollout undo "deployment/$name"
    exit 1
  fi
done
