#!/bin/sh
# Container entrypoint for the hosted testnet demo: five Fiber nodes, the demo-network setup, and the engine.
# Keys are generated on first boot inside the data volume and never printed.
set -eu

DATA=${DATA_DIR:-/data}
APP=$(cd "$(dirname "$0")/.." && pwd)
CKB_RPC_URL=${CKB_RPC:-https://testnet.ckb.dev/}
TEMPLATE=/opt/fnn/config/testnet/config.yml
umask 077
mkdir -p "$DATA"

if [ ! -f "$DATA/secrets.env" ]; then
  printf 'FIBER_SECRET_KEY_PASSWORD=%s\n' "$(openssl rand -hex 24)" > "$DATA/secrets.env"
fi
set -a; . "$DATA/secrets.env"; set +a
[ -f "$DATA/registry.key" ] || printf '0x%s\n' "$(openssl rand -hex 32)" > "$DATA/registry.key"

# Writes one node's config from fnn's testnet template, and fails if a setting did not apply.
write_config() { # name rpc-port p2p-port
  dir="$DATA/nodes/$1"
  mkdir -p "$dir/ckb"
  [ -f "$dir/ckb/key" ] || openssl rand -hex 32 > "$dir/ckb/key"
  sed -e "s|/ip4/0.0.0.0/tcp/8228|/ip4/127.0.0.1/tcp/$3|" \
      -e "s|127.0.0.1:8227|127.0.0.1:$2|" \
      -e 's|announce_listening_addr: true|announce_listening_addr: false|' \
      -e "s|rpc_url: \"https://testnet.ckbapp.dev/\"|rpc_url: \"$CKB_RPC_URL\"|" \
      "$TEMPLATE" > "$dir/config.yml"
  for want in "/ip4/127.0.0.1/tcp/$3" "127.0.0.1:$2" "rpc_url: \"$CKB_RPC_URL\""; do
    grep -qF "$want" "$dir/config.yml" || { echo "config for $1 is missing $want; fnn's template changed" >&2; exit 1; }
  done
}

# Runs one node and restarts it if it stops.
run_node() { # name
  while true; do
    RUST_LOG=${RUST_LOG:-warn} /opt/fnn/fnn -c "$DATA/nodes/$1/config.yml" -d "$DATA/nodes/$1" 2>&1 | sed -u "s/^/[$1] /" || true
    echo "[$1] stopped; restarting in 5 s"
    sleep 5
  done
}

for spec in "customer 8227 8228" "business 8237 8238" "owner1 8247 8248" "owner2 8257 8258" "owner3 8267 8268"; do
  # shellcheck disable=SC2086
  set -- $spec
  write_config "$1" "$2" "$3"
  run_node "$1" &
done

export ADMIN_KEY_FILE="$DATA/registry.key"
export CLUE_DB="$DATA/clue-v3.db"
export DEMO_BUSINESS_NAME="${DEMO_BUSINESS_NAME:-Maple Court}"
export DEMO_ADMIN_KEY_FILE="$DATA/registry.key"
export DEMO_TYPE_ARGS_FILE="$DATA/demo-registry"

# Setup and demo upkeep, restarted if it stops.
( while true; do node "$APP/scripts/demo-network.ts" || true; sleep 30; done ) &

exec node "$APP/src/main.ts"
