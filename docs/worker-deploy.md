# Chat Worker Deployment

One worker handles all clients. Deploy once, add clients via KV.

---

## First-time setup

### 1. Install Wrangler
```bash
npm install -g wrangler
wrangler login
```

### 2. Create KV namespace
```bash
cd worker
wrangler kv namespace create CLIENT_CONFIGS
```
Copy the `id` it outputs and paste it into `worker/wrangler.toml`.

### 3. Set your API key (never goes in any file)
```bash
wrangler secret put ANTHROPIC_API_KEY
# paste your key when prompted
```

### 4. Deploy
```bash
cd worker
wrangler deploy
```
Your worker URL will be: `https://hvac-chat-proxy.<your-subdomain>.workers.dev`
Put this URL in `WORKER_URL` in each client's `client.json`.

---

## Adding a new client

After building a client site:
```bash
node worker/upload-client.js <client-slug>
```

This reads `clients/<slug>/client.json` and uploads the chat config to KV.
No redeployment needed — KV updates are live immediately.

---

## Per-client config fields (in client.json)

The upload script maps these automatically:

| client.json field | KV field |
|---|---|
| BUSINESS_NAME | businessName |
| INDUSTRY | industry |
| PHONE_DISPLAY | phone |
| AREA_1..8 | serviceAreas |
| CALENDLY_URL | calendlyUrl |
| HOURS (optional) | hours |
| PRICING_NOTE (optional) | pricing |

Add `HOURS` and `PRICING_NOTE` to `client.json` if the client wants specific info in the chatbot.

---

## Rate limits

Default: 20 requests/hour per IP. Adjust `RATE_LIMIT` in `worker/index.js` if needed.
For stricter enforcement, use Cloudflare's built-in Rate Limiting rules in the dashboard.

---

## Updating the worker
```bash
cd worker
wrangler deploy
```
Deploys in ~10 seconds. Zero downtime.
