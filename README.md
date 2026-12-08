# Mars: The Last Descent 🚀

An educational open-world sci-fi adventure where you explore the Martian surface alongside your robotic cat companion, **NOVA**. Discover historical robotic explorers from NASA and international space agencies, salvage critical components, recalibrate guidance and propulsion systems, and return home to Earth.

![License](https://img.shields.io/badge/license-CC0--1.0-blue.svg)
![React](https://img.shields.io/badge/react-19-cyan.svg)
![TypeScript](https://img.shields.io/badge/typescript-5.8-blue.svg)
![Vite](https://img.shields.io/badge/vite-8.3-purple.svg)

---

## 🎮 Key Features

- **Endless Martian Open World**: Infinite, deterministic chunk-based terrain generated via multi-octave 2D Perlin noise. Features 4 rich biomes (Regolith Plains, Sand Dunes, Polar Ice Caps, and Sedimentary Clay Basins) with dithered biome transitions and dynamic ground debris.
- **Dynamic Martian Sol Day/Night Cycle & 2D Lighting Engine**: Real-time 180s Sol progression shifting smoothly between daylight, Martian amber twilight, and starry nights. High-performance offscreen 2D lighting engine rendering player directional suit headlight cones, NOVA optic beams, and luminescent rover beacon halos.
- **Jetpack Sprint & Dynamic Footstep Trails**: Hold thrusters to sprint at 1.65x speed with jetpack audio and spark trails, accompanied by persistent biome-reactive foot treadmarks, paw prints, and atmospheric dust puffs.
- **NOVA Robotic Companion Mechanics**:
  - **Sonar Radar Ping Wave**: Release an acoustic ping wave that clears local fog of war and projects holographic compass needles pointing directly toward undiscovered rovers and wrecks with live distance readouts.
  - **Companion Petting & Morale Overdrive**: Interact with NOVA (`[P]`) for synthesized purrs, floating heart motes, and a temporary +15% exploration movement speed buff.
- **Field Science Mineralogy & Geological Collectibles**: Discover and sample 6 authentic Martian mineral specimens (Hematite "Blueberries", Volcanic Olivine Geodes, Polar Cryo-Ice Cores, Ancient Chondrite Meteorites, Perchlorate Salt Crusts, and Siliceous Fossil Slabs) with dedicated codex entries containing real NASA exploration history.
- **8 Authentic Historical Robotic Missions**:
  1. *Sojourner Microrover & Pathfinder* (1997)
  2. *Opportunity Rover (MER-B)* (2004)
  3. *InSight Geophysical Station & SEIS Dome* (2018)
  4. *Spirit Rover at Gusev Crater* (2004)
  5. *Deep Space Relay Array* (Parabolic DSN Antenna)
  6. *Phoenix Polar Ice Lander* (2008)
  7. *Apollo Lunar Roving Vehicle (LRV)* (1972)
  8. *Surveyor 3 Surface Sampler* (1967)
- **100% CC0 Procedural Pixel Art**: Bespoke runtime procedural rendering for player 4-directional walk cycles, NOVA companion animations, field specimens, ship stages, and 16x16 part icons. Zero external placeholder assets.
- **Procedural WebAudio Synthesizer Engine**: Real-time synthesized footsteps tailored to terrain (regolith crunch, sand scuff, snow squeak, grass, metal), jetpack thruster burns, sonar pings, robotic purrs, chime discoveries, dynamic ambient biome winds with smooth crossfading, and launch thruster roars. Zero external `.mp3` or `.wav` dependencies.
- **Circular Radar Minimap & Fullscreen Tactical Map**: Circular HUD minimap with real-time fog of war, equipment blips, and an expandable full-world tactical overlay (`[M]`).
- **Complete Expedition Loop**: Explore -> Scan & Salvage 8 Parts -> Collect Field Science -> Return to Crashed Ship -> Calibrate Subsystems -> Cinematic Launch -> Epilogue Victory Screen -> New Game / Replay Seed.
- **Robust Auto-Saving**: Automatic localStorage persistence with corrupted state fallback and clean reset options.
- **Legacy Story Archives**: Includes original linear narrative chapters (Earth Kola Superdeep Borehole, Lunar ALSEP Exploration, Mars Atmospheric Entry & Crash, and Convection Storm Crisis).

---
#???
## 🕹️ Controls

| Action | Desktop Keybinding | Mobile Touch Control |
| :--- | :--- | :--- |
| **Move Explorer** | `W`, `A`, `S`, `D` or Arrow Keys | On-Screen Virtual D-Pad |
| **Jetpack Sprint / Thrusters** | Hold `[Shift]` | Hold `[BOOST]` Button |
| **NOVA Sonar Radar Ping** | `[Space]` or `[Q]` *(in open terrain)* | Tap `[SCAN]` Button |
| **Pet Companion NOVA** | `[P]` *(near NOVA)* | Tap NOVA Companion |
| **Interact / Salvage / Sample** | `[E]` or `Enter` *(or `[Space]` near object)* | Proximity Action Button |
| **Toggle Tactical Map** | `[M]` or Click Minimap | Tap Minimap Radar |
| **Open Mission Codex** | `[C]` or Header Button | Top Header Codex Button |
| **Mission Settings & Volume** | Header Cog Icon | Header Cog Icon |
| **Developer Debug HUD** | `F3` *(Only in dev mode or with `?debug=1`)* | Available via `?debug=1` |

---

## 🛠️ Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher (v22 recommended; matches CI)
- `npm`

### Installation & Environment Setup
```bash
git clone <your-repo-url>
cd Mars-The-Last-Descent
npm install
cp .env.example .env.local
```

Configure `.env.local` (all variables are optional unless testing live Gemini AI chat):
- `GEMINI_API_KEY`: Server-side Gemini API key used by the Vercel proxy (`api/chat.ts`) and Vite's dev/preview `/api/chat` middleware. Never put a real Gemini key in a `VITE_*` variable for production builds.
- `ALLOWED_ORIGINS`: Comma-separated allowed CORS origins for `/api/chat` (defaults to `localhost` / `127.0.0.1` when unset).
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`: Optional. When both are set, the `/api/chat` rate limit (20 requests/minute per IP) is shared across all serverless instances via Upstash Redis; otherwise each instance keeps its own in-memory count.
- `GEMINI_MODEL`: Optional server-side model override (defaults to `gemini-3.6-flash` with `gemini-3.5-flash` fallback).
- `VITE_CHAT_PROXY_URL`: Public URL of your deployed `/api/chat` proxy for static production hosting (leave empty locally to use same-origin `/api/chat`).
- `VITE_NASA_API_KEY`: NASA Open API key (defaults to `DEMO_KEY`).
- `VITE_GEMINI_API_KEY`: Dev-only fallback read **only** in `npm run dev` builds; ignored in production builds.

### Running Locally (Development Mode)
```bash
npm run dev
```
Open `http://localhost:3000` in your browser. Append `?debug=1` to enable the F3 debug overlay and developer test helpers.

### Production Build & Preview
```bash
npm run build
npm run preview
```
Build output is written to `dist/` with code-splitting (`React.lazy`) and relative asset paths (`base: './'`).

### Running Tests & QA
```bash
# TypeScript strict type-checking
npm run lint

# Vitest unit tests (world noise/chunks/collision, saveManager migration, mini-game rules)
npm test

# NOVA server-side prompt & knowledge verification
npm run test:nova

# Build + full Playwright E2E playthrough QA suite (Desktop 1366x768 & Mobile 390x844;
# starts its own static server serving dist/ on http://127.0.0.1:4195)
npm run build && npm run qa

# NOVA chat modal & /api/chat proxy QA test
node scripts/qa_nova_chat.mjs
```

---

## 📁 Project Structure

```
├── api/                    # Vercel serverless AI chat proxy (chat.ts)
├── docs/archive/           # Historical architecture audit documents
├── public/                 # Static assets & favicon.svg
├── scripts/                # Playwright QA runners and atlas tooling
├── src/
│   ├── assets/             # Spritesheet atlas (characters.png) & WebP backdrops
│   ├── components/         # React scenes, modals, HUD, and MiniGames/
│   │   ├── moon/           # MoonScene input, update, renderer, HUD & modals
│   │   └── world/          # WorldScene input, update, renderer, HUD & modals
│   ├── data/               # Equipment, samples, landmarks, logs, NOVA context/knowledge
│   ├── render/             # Canvas 2D sprite atlas, tiles, minimap & shared render helpers
│   ├── services/           # Gemini chat client & NASA Mars/Moon telemetry service
│   ├── systems/            # WebAudio engine, saveManager, input/a11y hooks & debug gating
│   ├── world/              # Perlin noise, chunks, biomes, collision & placement
│   ├── App.tsx             # Root router & campaign chapter state machine
│   └── main.tsx            # Application entrypoint
├── ASSET_LICENSES.md       # Asset provenance and licensing breakdown
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 🚀 Deployment Guide

For a step-by-step checklist, including how to protect the Gemini key with a quota and budget, see [DEPLOYMENT.md](DEPLOYMENT.md).

The application splits into two deploy targets: a static frontend on **GitHub Pages** and the Gemini AI companion proxy (`api/chat.ts`) on **Vercel**.

### 1. Vercel Proxy (`api/chat.ts`)
1. Import the repository into Vercel as a Node/Vite project (exposes `api/chat.ts` at `/api/chat`).
2. Configure **Environment Variables** in Vercel Project Settings:
   - `GEMINI_API_KEY`: Your server-side Gemini API key (**Required** for live NOVA AI chat; kept private on the server).
   - `ALLOWED_ORIGINS`: Comma-separated allow-list of allowed frontend origins (e.g. `https://<your-username>.github.io,https://<your-project>.vercel.app`).
   - `GEMINI_MODEL` *(optional)*: Model override (defaults to `gemini-3.6-flash`).
   - `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` *(optional)*: Share the per-IP rate limit across all Vercel instances. Without them the limit is per warm instance only.

### 2. GitHub Pages Frontend (`.github/workflows/deploy.yml`)
1. In GitHub, open **Settings** > **Pages** and set **Source** to **GitHub Actions**.
2. In **Settings** > **Secrets and variables** > **Actions**, configure:
   - `VITE_CHAT_PROXY_URL` *(Secret)*: Your deployed Vercel endpoint URL, e.g. `https://<your-project>.vercel.app/api/chat`.
   - `VITE_NASA_API_KEY` *(Secret, optional)*: NASA Open API key (defaults to `DEMO_KEY` if omitted).
   - Do **not** set `VITE_GEMINI_API_KEY` in GitHub Secrets—static builds bundle `VITE_*` variables into public JavaScript.
3. Pushes to `main` run `npm ci`, `npm run lint`, `npm test`, `npm run build`, and publish `dist/` via GitHub Pages.

### 📦 Share the Source
To package the project source cleanly without `node_modules` or `.git`:
```bash
git archive --format=zip -o ../Mars-src.zip HEAD
```
This creates a clean zip archive containing only the tracked repository files.

---

## 📄 Licensing & Attributions
- **Software Code**: MIT License. See [LICENSE](LICENSE).
- **Pixel Art & Audio Engine**: CC0 1.0 Universal Public Domain Dedication.
- **Source Sheets**: Source sheets are not in the repo; the committed `src/assets/characters.png` is the built atlas.
- **Educational Media**: NASA / JPL-Caltech public-domain photography and mission archives. See [ASSET_LICENSES.md](ASSET_LICENSES.md) for complete details.


