# Ghost Site Workflow

A ghost site is a pre-built version of a prospect's site you show them during a cold outreach demo.
Goal: build and deploy one in under 10 minutes before a demo call.

---

## What You Need Before the Call
- Prospect's business name, phone, city, rough service area
- Their logo color (check their existing site or GMB listing)
- Pull 3 real reviews from their Google listing (copy/paste)
- Their current site URL to screenshot for the "before" comparison

---

## Step-by-Step (10 min target)

### 1. Scaffold (1 min)
```bash
./scripts/new-client.sh hvac "Metro Cooling" --ghost
```

### 2. Fill in client.json (5 min)
Open `clients/metro-cooling/client.json` and update:

| Field | Where to get it |
|---|---|
| BUSINESS_NAME | Their GMB listing |
| PHONE_DISPLAY / PHONE_RAW | Their GMB or existing site |
| EMAIL | Their existing site |
| ADDRESS_* | Their GMB listing |
| SERVICE_AREA_SHORT | City + "and surrounding areas" |
| AREA_1..8 | Cities from their GMB service area |
| COLOR_PRIMARY | Eyedrop their logo color |
| COLOR_ACCENT | Pick a complementary warm tone |
| GOOGLE_RATING | From their GMB |
| REVIEW_1..3 | Copy from Google reviews |
| STAT_YEARS | From "Years in business" on GMB or their site |
| PROMO_TEXT | Generic: "Free AC tune-up with any repair" |

For ghost sites, STAT_JOBS can stay at default or be removed.

### 3. Build (10 sec)
```bash
node scripts/build.js metro-cooling
```

### 4. Push to GitHub + Deploy (2 min)
```bash
cd clients/metro-cooling
git init && git add . && git commit -m "ghost"
gh repo create metro-cooling-preview --private --source=. --push
```
Then connect to Cloudflare Pages (see cloudflare-deploy.md).
URL: `metro-cooling-preview.pages.dev`

### 5. Verify (1 min)
Open the `.pages.dev` URL, confirm it looks right, screenshot for backup.

---

## During the Demo Call

1. Screen share their current site — don't say anything, let them see it
2. Point out 2–3 specific issues:
   - Phone number not visible above the fold
   - No contact form
   - Slow load / poor mobile layout
   - No reviews displayed
3. Switch to your ghost site
4. Let the visual contrast do the selling

Script:
> "This is what we built based on your business. Everything is placeholder right now — your real photos, reviews, and offers would go here. We can have this live with your domain in 24 hours."

---

## After Close
1. Update `client.json` with final details from onboarding form
2. Rebuild: `node scripts/build.js metro-cooling`
3. Add their real domain in Cloudflare Pages → Custom Domains
4. Done

---

## Ghost Site Naming Convention
Use `[clientslug]-preview` for ghost repos to keep them clearly separate from live client repos.

Example:
- Ghost: `metro-cooling-preview` → `metro-cooling-preview.pages.dev`
- Live: `metro-cooling` → `metrocooling.com`

---

## Speed Tips
- Keep a filled `client.json` from a recent similar client as a cheat sheet
- Pre-set `COLOR_PRIMARY: "#0f62fe"` as default blue — works for most HVAC brands until you get their real color
- The `.pages.dev` URL is enough for a demo — don't waste time on custom domains before close
