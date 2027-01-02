#!/usr/bin/env bash
# Run against a local Docker Engine with Compose 2.24.4+ and a prebuilt relay image.
set -euo pipefail
cd "$(dirname "$0")"
export RR_DOMAIN=localhost RR_ROOMS=2 RR_IMAGE="${RR_IMAGE:?Set RR_IMAGE to a local relay image}"
export NO_PROXY=localhost,127.0.0.1
temp="$(mktemp -d)"
project="rr-test-${temp##*.}"
project="${project,,}"
cat > "$temp/loopback.yaml" <<'YAML'
services:
  edge:
    ports: !override
      - "127.0.0.1::8080"
      - "127.0.0.1::8443"
YAML
stack() {
  docker compose -p "$project" -f compose.yaml -f "$temp/loopback.yaml" "$@"
}
cleanup() {
  # Only the isolated test project owns these disposable certificates.
  stack down --volumes
  rm -rf "$temp"
}
stack config --quiet
trap cleanup EXIT
stack up -d --wait --wait-timeout 120
http="$(stack port edge 8080)"
https="$(stack port edge 8443)"
test "${http%:*}" = 127.0.0.1
test "${https%:*}" = 127.0.0.1
for attempt in {1..15}; do
  if stack exec -T edge cat /data/caddy/pki/authorities/local/root.crt > "$temp/root.crt"; then
    break
  fi
  sleep 1
done
test -s "$temp/root.crt"
redirect="$(curl --retry 5 --retry-all-errors -fsSI -H 'Host: localhost' -o /dev/null -w '%{redirect_url}' "http://$http/")"
test "$redirect" = 'https://localhost/'
NODE_EXTRA_CA_CERTS="$temp/root.crt" node check.mjs "https://localhost:${https##*:}"
