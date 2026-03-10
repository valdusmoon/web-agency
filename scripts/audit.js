#!/usr/bin/env node
/**
 * audit.js — fetch a contractor site and generate an AI audit + cold call script
 *
 * Usage:
 *   node scripts/audit.js <url> [business_name]
 *
 * Example:
 *   node scripts/audit.js https://www.fccomfort.com "First Choice Comfort"
 *
 * Requires:
 *   ANTHROPIC_API_KEY env var set (or in .env file)
 */

require('dotenv').config({ path: '.env' });
const Anthropic = require('@anthropic-ai/sdk');

const url = process.argv[2];
const businessName = process.argv[3] || url;

if (!url) {
  console.error('Usage: node scripts/audit.js <url> [business_name]');
  process.exit(1);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('Missing ANTHROPIC_API_KEY — add it to .env');
  process.exit(1);
}

const client = new Anthropic();

async function fetchHTML(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; site-auditor/1.0)',
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const AUDIT_PROMPT = `You are an expert web conversion consultant for local home service businesses (HVAC, plumbing, roofing, etc).

Analyze the HTML below and produce:

1. SITE ISSUES (bullet list, max 6)
   Focus on: phone visibility, CTA clarity, mobile usability, trust signals, load speed indicators, missing sections (reviews, service areas, offers).
   Be specific — mention actual element names or copy where relevant.

2. COLD CALL SCRIPT (2–3 sentences)
   Casual, conversational. Reference 1–2 specific issues from the site.
   Goal: get them to agree to a 10-minute demo call.

Business: {{BUSINESS_NAME}}

HTML:
{{HTML}}`;

async function audit(url, businessName) {
  console.log(`\nFetching ${url}...`);
  let html;
  try {
    html = await fetchHTML(url);
  } catch (err) {
    console.error(`Failed to fetch: ${err.message}`);
    process.exit(1);
  }

  // Trim HTML to keep token count reasonable — first 15k chars covers most homepages
  const trimmed = html.slice(0, 15000);

  const prompt = AUDIT_PROMPT
    .replace('{{BUSINESS_NAME}}', businessName)
    .replace('{{HTML}}', trimmed);

  console.log('Running audit...\n');

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  });

  console.log('='.repeat(60));
  console.log(`AUDIT: ${businessName}`);
  console.log(`URL:   ${url}`);
  console.log('='.repeat(60));
  console.log(message.content[0].text);
  console.log('='.repeat(60));
}

audit(url, businessName);
