#!/usr/bin/env bash
# new-client.sh — scaffold a new client site from a template
#
# Usage:
#   ./scripts/new-client.sh <industry> "<Client Name>" [--ghost]
#
# Examples:
#   ./scripts/new-client.sh hvac "Joe's HVAC"           # full client
#   ./scripts/new-client.sh hvac "Metro Cooling" --ghost # ghost site (demo only)
#
# What it does:
#   1. Creates clients/<slug>/ from templates/<industry>/
#   2. Copies config.default.json to client.json
#   3. Sets BUSINESS_NAME and INDUSTRY in client.json
#   4. Prints next steps

set -e

INDUSTRY=${1:-hvac}
CLIENT_NAME=$2
MODE=${3:-""}

if [ -z "$CLIENT_NAME" ]; then
  echo "Usage: ./scripts/new-client.sh <industry> \"Client Name\" [--ghost]"
  exit 1
fi

# Slugify: lowercase, spaces/special chars → hyphens
SLUG=$(echo "$CLIENT_NAME" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9]/-/g' | sed 's/-\+/-/g' | sed 's/^-//' | sed 's/-$//')

TEMPLATE_DIR="templates/$INDUSTRY"
CLIENT_DIR="clients/$SLUG"

if [ ! -d "$TEMPLATE_DIR" ]; then
  echo "Error: template not found at $TEMPLATE_DIR"
  exit 1
fi

if [ -d "$CLIENT_DIR" ]; then
  echo "Error: $CLIENT_DIR already exists"
  exit 1
fi

# Copy template
cp -r "$TEMPLATE_DIR" "$CLIENT_DIR"

# Inject BUSINESS_NAME, INDUSTRY, and GHOST flag into client.json
node -e "
  const fs = require('fs');
  const cfg = JSON.parse(fs.readFileSync('$CLIENT_DIR/config.default.json', 'utf8'));
  cfg.INDUSTRY = '$INDUSTRY';
  cfg.BUSINESS_NAME = '$CLIENT_NAME';
  cfg.BUSINESS_NAME_SHORT = '$CLIENT_NAME';
  cfg.GHOST = '$MODE' === '--ghost';
  fs.writeFileSync('$CLIENT_DIR/client.json', JSON.stringify(cfg, null, 2));
"

# Remove the default config from the client folder (keep it clean)
rm "$CLIENT_DIR/config.default.json"

echo ""
echo "✓ Scaffolded: $CLIENT_DIR"
echo ""
echo "Next steps:"
echo "  1. Edit $CLIENT_DIR/client.json with client details"
echo "  2. node scripts/build.js $SLUG"
echo "  3. Open clients/$SLUG/index.html in browser to preview"
echo "  4. Push clients/$SLUG/ to a new GitHub repo"
echo "  5. Connect to Cloudflare Pages (see docs/cloudflare-deploy.md)"
if [ "$MODE" = "--ghost" ]; then
  echo ""
  echo "  Ghost site mode — see docs/ghost-site-workflow.md"
fi
echo ""
