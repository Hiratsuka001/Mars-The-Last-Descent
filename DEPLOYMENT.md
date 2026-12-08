# Deployment checklist

The game runs in two parts:

- **Frontend** — static files built by Vite, published to **GitHub Pages** by `.github/workflows/deploy.yml` on every push to `main`.
- **NOVA chat proxy** — `api/chat.ts`, deployed as a serverless function on **Vercel**. It holds the Gemini key so the key never reaches players' browsers.

The game works without the proxy: NOVA falls back to its offline answers. Live AI chat needs both parts.

## 1. Vercel (chat proxy)

1. Import the repository into Vercel. `api/chat.ts` is served at `https://<project>.vercel.app/api/chat`.
2. In **Project Settings → Environment Variables**, set:

   | Variable | Required | Value |
   |---|---|---|
   | `GEMINI_API_KEY` | Yes | Your Gemini API key. Server-side only. |
   | `ALLOWED_ORIGINS` | Yes | Comma-separated sites allowed to call the proxy, e.g. `https://<user>.github.io`. Use the origin only: no path, no trailing slash. If unset, only `localhost` is allowed. |
   | `GEMINI_MODEL` | No | Model override. Default `gemini-3.6-flash`, falling back to `gemini-3.5-flash`. |
   | `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | No | Shares the rate limit (20 requests/minute per IP) across all Vercel instances. Without them, each instance counts separately. |

3. Redeploy after changing variables.

   > The rate limit identifies callers by `x-vercel-forwarded-for`, then `x-real-ip`. Vercel sets these itself. On another host, make sure your proxy overwrites those headers; otherwise clients can fake them and get around the limit.
4. Check it: `curl -X POST https://<project>.vercel.app/api/chat -H "Content-Type: application/json" -d '{"contents":[{"role":"user","parts":[{"text":"hello"}]}]}'` should return JSON with a `reply`.

## 2. GitHub Pages (frontend)

1. **Settings → Pages → Source**: choose **GitHub Actions**.
2. **Settings → Secrets and variables → Actions**, add:

   | Secret | Required | Value |
   |---|---|---|
   | `VITE_CHAT_PROXY_URL` | For live chat | `https://<project>.vercel.app/api/chat` |
   | `VITE_NASA_API_KEY` | Recommended | A free key from <https://api.nasa.gov>. Without it the game uses `DEMO_KEY`, which is heavily rate-limited. |

   Never add a `VITE_GEMINI_API_KEY` secret: every `VITE_*` value is bundled into the public JavaScript.
3. Push to `main`. The workflow type-checks, lints, runs the unit tests, builds and deploys.

## 3. Protect the Gemini key (strongly recommended)

The proxy limits each IP, but someone with many IPs could still run up usage. In **Google Cloud Console** (or Google AI Studio) for the project that owns the key:

- Set a **budget with alerts** under Billing → Budgets & alerts.
- Lower the **quota** for the Generative Language API (requests per minute and per day) to what the game really needs.
- Restrict the key to the **Generative Language API** only.

If the key ever leaks, rotate it in Google Cloud and update `GEMINI_API_KEY` in Vercel.

## 4. After deploying

- Open the Pages site, start the game and open NOVA chat (`N`). A live reply means the proxy works. Offline-style answers mean check `VITE_CHAT_PROXY_URL` and `ALLOWED_ORIGINS`.
- The developer key/proxy settings in the chat window are hidden on the live site. Add `?debug=1` to the URL to show them for testing.
- Pull requests run the full Playwright playthrough (`.github/workflows/qa.yml`). Screenshots are attached to each run.
