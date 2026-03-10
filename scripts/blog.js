#!/usr/bin/env node
/**
 * blog.js — generate an SEO blog post for a client site
 *
 * Usage:
 *   node scripts/blog.js <client-slug> "<topic>"
 *
 * Example:
 *   node scripts/blog.js joes-hvac "how to know when to replace your AC"
 *
 * Output:
 *   clients/<slug>/blog/<post-slug>.html
 */

require('dotenv').config({ path: '.env' });
const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');
const path = require('path');

const slug = process.argv[2];
const topic = process.argv[3];

if (!slug || !topic) {
  console.error('Usage: node scripts/blog.js <client-slug> "<topic>"');
  process.exit(1);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('Missing ANTHROPIC_API_KEY in .env');
  process.exit(1);
}

const client = new Anthropic();

const configPath = path.join('clients', slug, 'client.json');
if (!fs.existsSync(configPath)) {
  console.error(`No client.json at ${configPath} — run new-client.sh first`);
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const industry = config.INDUSTRY || 'hvac';
const templatePath = path.join('templates', industry, 'blog-post.html');

const BLOG_PROMPT = `You are an SEO content writer for local home service businesses.

Write a blog post for an HVAC company with these details:
- Business: {{BUSINESS_NAME}}
- Service area: {{SERVICE_AREA}}
- Topic: {{TOPIC}}

Requirements:
- Title: SEO-optimized, include location and main keyword naturally
- Meta description: 150-160 characters, include location + keyword
- Category: short label (e.g. "Cooling Tips", "HVAC Advice", "Energy Savings")
- Body: 700-900 words, written for homeowners not HVAC techs
  - Use 3-4 H2 subheadings
  - Practical and helpful, no fluff
  - Mention the service area naturally 2-3 times
  - End with a paragraph that leads into needing a professional (sets up the CTA)
  - Use plain HTML only: <h2>, <p>, <ul>, <li> — no divs, no classes, no inline styles

Respond in this exact JSON format (no markdown, just raw JSON):
{
  "title": "...",
  "meta_description": "...",
  "category": "...",
  "post_slug": "url-friendly-slug-here",
  "body": "<h2>...</h2><p>...</p>..."
}`;

function toPostSlug(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function generatePost() {
  const prompt = BLOG_PROMPT
    .replace('{{BUSINESS_NAME}}', config.BUSINESS_NAME)
    .replace('{{SERVICE_AREA}}', config.SERVICE_AREA_SHORT)
    .replace('{{TOPIC}}', topic);

  console.log(`Generating post: "${topic}" for ${config.BUSINESS_NAME}...`);

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
  });

  let result;
  try {
    result = JSON.parse(message.content[0].text);
  } catch {
    console.error('Failed to parse LLM response as JSON:');
    console.error(message.content[0].text);
    process.exit(1);
  }

  // Load blog post template
  if (!fs.existsSync(templatePath)) {
    console.error(`No blog template at ${templatePath}`);
    process.exit(1);
  }

  const now = new Date();
  const postDate = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const postSlug = result.post_slug || toPostSlug(topic);

  const vars = {
    ...config,
    YEAR: now.getFullYear().toString(),
    POST_TITLE: result.title,
    POST_META_DESCRIPTION: result.meta_description,
    POST_CATEGORY: result.category,
    POST_DATE: postDate,
    POST_BODY: result.body,
  };

  let html = fs.readFileSync(templatePath, 'utf8');
  Object.entries(vars).forEach(([key, val]) => {
    if (typeof val === 'string') {
      html = html.split(`{{${key}}}`).join(val);
    }
  });

  // Write output
  const blogDir = path.join('clients', slug, 'blog');
  fs.mkdirSync(blogDir, { recursive: true });
  const outPath = path.join(blogDir, `${postSlug}.html`);
  fs.writeFileSync(outPath, html);

  console.log(`\n✓ Post generated: ${outPath}`);
  console.log(`  Title:    ${result.title}`);
  console.log(`  Slug:     ${postSlug}`);
  console.log(`  Category: ${result.category}`);
}

generatePost();
