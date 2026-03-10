/**
 * Cloudflare Worker — Chat API Proxy
 *
 * - Keeps ANTHROPIC_API_KEY server-side
 * - Loads client config from KV store by clientId
 * - Rate limits by IP (20 requests/hour)
 * - Detects booking intent, signals widget to open Calendly
 *
 * Env vars (set via: wrangler secret put ANTHROPIC_API_KEY):
 *   ANTHROPIC_API_KEY — your Anthropic key
 *
 * KV binding (set in wrangler.toml):
 *   CLIENT_CONFIGS — stores client configs keyed by clientId (slug)
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// In-memory rate limit store (resets per Worker isolate restart)
// Good enough for abuse prevention — use KV for stricter enforcement
const rateLimitMap = new Map();
const RATE_LIMIT = 20;       // max requests
const RATE_WINDOW = 60 * 60; // per hour (seconds)

function checkRateLimit(ip) {
  const now = Math.floor(Date.now() / 1000);
  const entry = rateLimitMap.get(ip);
  if (!entry || now - entry.ts > RATE_WINDOW) {
    rateLimitMap.set(ip, { ts: now, count: 1 });
    return true;
  }
  if (entry.count >= RATE_LIMIT) return false;
  entry.count++;
  return true;
}

function buildSystemPrompt(config) {
  return `You are a helpful assistant for ${config.businessName}, a local ${config.industry || 'HVAC'} company.

Business details:
- Phone: ${config.phone}
- Services: ${config.services.join(', ')}
- Service areas: ${config.serviceAreas.join(', ')}
- Hours: ${config.hours}
- Pricing: ${config.pricing}

Rules:
- Keep responses short and friendly (2-3 sentences max)
- If someone asks about pricing, give a general range and encourage them to call or book for an exact quote
- If someone wants to schedule, book an appointment, or asks about availability, set action to "book"
- Never make up specific prices or availability — direct them to call or book
- Always end with a helpful nudge toward calling or booking if relevant

Respond in this exact JSON format:
{"reply": "your response here", "action": null}

For booking intent, use:
{"reply": "your response here", "action": "book"}`;
}

export default {
  async fetch(request, env) {
    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    // Rate limit
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(ip)) {
      return new Response(JSON.stringify({ error: 'Too many requests' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    const { clientId, messages } = body;
    if (!clientId || !messages?.length) {
      return new Response(JSON.stringify({ error: 'Missing clientId or messages' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    // Load client config from KV
    const clientConfig = await env.CLIENT_CONFIGS.get(clientId, 'json');
    if (!clientConfig) {
      return new Response(JSON.stringify({ error: 'Client not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    // Call Claude
    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 256,
        system: buildSystemPrompt(clientConfig),
        messages,
      }),
    });

    const claudeData = await claudeRes.json();

    let reply = "Sorry, I couldn't get a response. Please call us directly.";
    let action = null;

    try {
      const parsed = JSON.parse(claudeData.content[0].text);
      reply = parsed.reply;
      action = parsed.action || null;
    } catch {
      reply = claudeData.content[0]?.text || reply;
    }

    return new Response(JSON.stringify({ reply, action }), {
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
    });
  },
};
