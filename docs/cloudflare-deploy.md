# Cloudflare Pages Deployment

One-time setup per client. Takes ~5 minutes once you know the flow.

---

## Prerequisites
- GitHub account (free)
- Cloudflare account (free) — sign up at cloudflare.com
- Domain registered on Cloudflare Registrar (cheapest, no markup, at-cost)

---

## Per-Client Deploy Flow

### 1. Build the site locally
```bash
./scripts/new-client.sh hvac "Client Name"
# edit clients/client-slug/client.json
node scripts/build.js client-slug
```

### 2. Create a GitHub repo for the client
```bash
cd clients/client-slug
git init
git add .
git commit -m "initial"
gh repo create client-slug --private --source=. --push
```
Or manually on github.com → New Repository → push.

### 3. Connect to Cloudflare Pages
1. Go to **Cloudflare dashboard → Workers & Pages → Create → Pages**
2. Connect to Git → select the client's GitHub repo
3. Build settings:
   - Framework preset: **None**
   - Build command: *(leave blank)*
   - Build output directory: `/` (root)
4. Click **Save and Deploy**

Cloudflare will deploy in ~30 seconds. You get a free URL:
`client-slug.pages.dev`

### 4. Custom domain (after client pays)
1. Cloudflare Pages → your project → **Custom Domains** → Add domain
2. Enter their domain (e.g. `joeshvac.com`)
3. If domain is on Cloudflare: DNS auto-configures
4. If domain is elsewhere: client points nameservers to Cloudflare, or you add a CNAME record

---

## Auto-Deploy on Every Push
Once connected, every `git push` to the main branch auto-deploys.

```bash
# Make a change
vim clients/client-slug/client.json
node scripts/build.js client-slug
cd clients/client-slug
git add index.html
git commit -m "update phone number"
git push
# → live in ~30 seconds
```

---

## Ghost Sites (Pre-Demo)
Use the same flow but don't bother with a custom domain — the `.pages.dev` URL is enough for a demo call. After close, add their real domain.

See: `ghost-site-workflow.md`

---

## Domain Registration (Cloudflare Registrar)
1. Cloudflare dashboard → **Domain Registration → Register Domains**
2. Search + buy — at-cost pricing (~$8–12/yr for .com)
3. DNS is auto-managed within Cloudflare — no extra config

Charge client $100 one-time for domain setup. Domain itself costs you ~$10.

---

## Cloudflare Free Tier Limits
- Unlimited sites
- 500 deploys/month per project (more than enough)
- 100GB bandwidth/month per project
- Free SSL, CDN, DDoS protection included

You will not hit these limits with standard agency work.
