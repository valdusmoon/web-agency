#!/usr/bin/env node
/**
 * upload-client.js — push a client config to Cloudflare KV for the chat worker
 *
 * Usage:
 *   node worker/upload-client.js <client-slug>
 *
 * Example:
 *   node worker/upload-client.js metro-cooling
 *
 * Reads clients/<slug>/client.json and maps it to the KV schema the worker expects.
 * Requires wrangler to be installed: npm install -g wrangler
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const slug = process.argv[2];
if (!slug) {
  console.error('Usage: node worker/upload-client.js <client-slug>');
  process.exit(1);
}

const configPath = path.join('clients', slug, 'client.json');
if (!fs.existsSync(configPath)) {
  console.error(`No client.json at ${configPath}`);
  process.exit(1);
}

const c = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// Map client.json fields to the KV config schema the worker expects
const kvConfig = {
  businessName: c.BUSINESS_NAME,
  industry: c.INDUSTRY || 'HVAC',
  phone: c.PHONE_DISPLAY,
  services: [
    c.SERVICE_1 || 'AC Repair',
    c.SERVICE_2 || 'Heating Repair',
    c.SERVICE_3 || 'System Installation',
    c.SERVICE_4 || 'Maintenance Plans',
  ],
  serviceAreas: [
    c.AREA_1, c.AREA_2, c.AREA_3, c.AREA_4,
    c.AREA_5, c.AREA_6, c.AREA_7, c.AREA_8,
  ].filter(Boolean),
  hours: c.HOURS || 'Mon-Fri 8am-6pm, 24/7 emergency service',
  pricing: c.PRICING_NOTE || 'Service calls from $89. Free estimates on new installs. Financing available.',
  calendlyUrl: c.CALENDLY_URL,
};

const json = JSON.stringify(kvConfig);

// Write to a temp file and upload via wrangler
const tmpFile = path.join('clients', slug, 'kv-config.tmp.json');
fs.writeFileSync(tmpFile, json);

try {
  execSync(
    `wrangler kv key put --binding CLIENT_CONFIGS "${slug}" --path "${tmpFile}"`,
    { cwd: 'worker', stdio: 'inherit' }
  );
  console.log(`\n✓ Uploaded KV config for: ${slug}`);
} catch (err) {
  console.error('Upload failed — make sure wrangler is installed and you are logged in');
} finally {
  fs.unlinkSync(tmpFile);
}
