# Muhammad Tayyab Imran — Portfolio

Source for **https://tayyabimran.cv/**, a plain HTML, CSS and JavaScript portfolio with no frameworks and no build step.

## Pages

- `/` — home: hero, stats, seven projects, services, skills, training, feedback and contact.
- `/projects/healthbridge/` — HealthBridge AI
- `/projects/blood-donation/` — Blood Donation Management System
- `/projects/neuralchat/` — NeuralChat
- `/projects/jarvis/` — Jarvis
- `/projects/megatron-bot/` — Megatron-Bot
- `/projects/free-tools/` — Free Tools
- `/projects/tayyab-bot-api/` — tayyab-bot-api
- `/resume.pdf` — one-page resume; editable source is `resume.html`.

## Files

- `index.html` — home page, including the Supabase feedback and inquiry script.
- `styles.css`, `project.css`, `script.js` — shared design, case-study styles, navigation, theme picker and motion.
- `projects/*/index.html` — case-study pages.
- `resume.html` — editable resume source; `resume.pdf` is rendered from it.
- `assets/` — site icons, social preview and real project screenshots (`assets/shots/`).
- `supabase/portfolio_feedback.sql` — RLS policies, moderation column and database-side totals for `portfolio_feedback`.
- `supabase/functions/notify-inquiry/index.ts` — optional Edge Function that sends Telegram and/or email alerts for new inquiries.
- `manifest.json`, `robots.txt`, `sitemap.xml`, `CNAME` — site metadata; keep `CNAME` set to `tayyabimran.cv`.

## Local preview

Run from the repository root:

```bash
python -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/ and the case-study pages under `/projects/`.

## Resume

Edit `resume.html`, then render `resume.pdf` with headless Chrome (adjust the Chrome path if needed):

```bash
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --no-sandbox \
  --no-pdf-header-footer --print-to-pdf=resume.pdf \
  "file:///$(pwd -W)/resume.html"
```

Check that the PDF is still one A4 page and that the links work. The resume has no CGPA and no semester.

## Themes and accessibility

- Four colour themes (Warm Clay, Deep Space, Ink and Paper, Emerald Terminal) are stored in `localStorage` under `portfolio-theme`.
- Content is visible without JavaScript and with reduced motion. `script.js` adds motion only when it is allowed.
- Mobile header: at 560px and below the short wordmark and a single theme-cycle button are shown.
- Keep tap targets at least 44px and check 390, 768, 1366 and 1920px widths after layout changes.

## Feedback backend

`index.html` reads like/rating totals from `portfolio_feedback_totals()` and approved comments from the `portfolio_feedback` table in Supabase. Before the SQL migration is applied it falls back to reading like/rating rows in pages.

- Visitors can read likes, ratings and approved comments only.
- Visitors can insert validated rows with `approved = false`; inquiries are never readable by visitors.
- Approve comments in the Supabase Table Editor (`approved = true`), or with the service role.
- All inserts use `return=minimal`. New comments are shown as pending review.
- Do not commit service-role keys or other secrets. The anon key in `index.html` is a public client key; RLS enforces access.
- Run `supabase/portfolio_feedback.sql` only when setting up or changing the backend. For inquiry alerts, deploy `supabase/functions/notify-inquiry` and configure a Database Webhook on `INSERT` to `portfolio_feedback` with an `x-webhook-secret` header; set `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` and/or `RESEND_API_KEY`/`ALERT_EMAIL`/`ALERT_FROM` as function secrets.

## Editing and deploying

- Update the `?v=` query string on `styles.css`, `project.css` and `script.js` in `index.html` and every case-study page when shared assets change.
- Update `<lastmod>` dates in `sitemap.xml` and page meta descriptions when content changes.
- Keep project facts tied to the repositories or real screenshots; do not add invented numbers, results or generated screenshots.
- Pushing to `main` publishes the site with GitHub Pages. Never force-push or change `CNAME` unless the domain changes.
