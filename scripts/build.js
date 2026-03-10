#!/usr/bin/env node
/**
 * build.js — applies a client config to an industry template
 * Usage: node scripts/build.js <client-slug>
 * Example: node scripts/build.js joes-hvac
 *
 * Reads:  clients/<slug>/client.json
 * Reads:  templates/<industry>/index.html  (uses config.industry field)
 * Writes: clients/<slug>/index.html
 */

const fs = require('fs');
const path = require('path');

const slug = process.argv[2];
if (!slug) {
  console.error('Usage: node scripts/build.js <client-slug>');
  process.exit(1);
}

const clientDir = path.join('clients', slug);
const configPath = path.join(clientDir, 'client.json');

if (!fs.existsSync(configPath)) {
  console.error(`No client.json found at ${configPath}`);
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const industry = config.INDUSTRY || 'hvac';
const templatePath = path.join('templates', industry, 'index.html');

if (!fs.existsSync(templatePath)) {
  console.error(`No template found at ${templatePath}`);
  process.exit(1);
}

// Flatten config — arrays already need to be AREA_1..AREA_8 etc in JSON
// Add computed vars
const vars = {
  ...config,
  YEAR: new Date().getFullYear().toString(),
};

let html = fs.readFileSync(templatePath, 'utf8');

// Replace all {{VAR}} placeholders
Object.entries(vars).forEach(([key, val]) => {
  if (typeof val === 'string') {
    html = html.split(`{{${key}}}`).join(val);
  }
});

// Warn about any unreplaced placeholders
const remaining = [...html.matchAll(/\{\{([A-Z_0-9]+)\}\}/g)].map(m => m[1]);
if (remaining.length > 0) {
  console.warn('⚠ Unreplaced placeholders:', [...new Set(remaining)].join(', '));
}

fs.writeFileSync(path.join(clientDir, 'index.html'), html);
console.log(`✓ Built: clients/${slug}/index.html`);
