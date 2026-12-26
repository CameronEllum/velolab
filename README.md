# VeloLab — Modern Road Bike Repair Explorer

An interactive, static repair companion for a modern road bike. Explore an original procedural **Three.js** road bike, explode it into assemblies, click parts, describe symptoms in plain language, and follow source-backed repair guides with original SVG diagrams.

Built with **vanilla HTML, CSS and JavaScript**, Vite (build only), Three.js and MiniSearch. No framework, backend, database, account, API key or runtime AI service is required. It deploys as static files to **GitHub Pages**.

---

## Quick start

Requires **Node.js 24** (or another current LTS; see `.nvmrc`) and npm.

```bash
npm install
npm run dev          # Vite dev server with HMR
npm run build        # validate content, then build static site into dist/
npm run preview      # serve the production build locally
```

Do not open `index.html` directly from the filesystem: ES modules and the lazy-loaded 3D chunk need HTTP.

### Checks and tests

```bash
npm run validate:content   # JSON/reference/diagram/model-map validation gate
npm run test:unit          # Vitest: search, diagnosis, explode math, repository
npm run test:e2e           # Playwright browser tests (7 tests)
npm run check              # validate + unit tests + production build
```

`npm run test:e2e` uses the locally installed **Microsoft Edge** on Windows (`channel: 'msedge'`) so no browser download is needed. On other platforms install a browser once with `npx playwright install chromium` (or set `PW_CHANNEL=chrome`). The suite starts its own preview server on `127.0.0.1:4173` and a project-subpath test server on `127.0.0.1:4174`.

To preview the GitHub Pages-style subpath build manually:

```bash
npm run build
npm run preview:subpath     # http://127.0.0.1:4174/bike-repair-app/
```

---

## What is in the app

### Explore the 3D bike

- Original procedural modern carbon aero road bike: sculpted frame, dropped seatstays, full-carbon fork, aero cockpit, hydraulic flat-mount disc brakes, 700C deep-section wheels with spokes/tyres/rotors, 12-speed cassette, chainrings, chain and derailleurs.
- Studio-style dark viewport with PBR environment lighting, shadows, subtle turntable rings and HTML part labels.
- Orbit, pan, zoom, reset view and focus on a part.
- **16 selectable parts** grouped into six assemblies: Frameset, Cockpit, Contact points, Wheels, Brakes, Drivetrain.
- Select by clicking the model, the assembly tree, search results, guide tags or diagnosis causes.
- **Exploded view**: slider 0–100% plus animated Assemble / Explode buttons. Every part moves from its stored assembled position, so returning to 0% restores it exactly with no cumulative drift. At 100% all 16 parts are separated.
- **Isolate** hides everything except the selected part; **Labels** shows all part labels; **Reset view** returns to the studio camera.
- Keyboard-accessible equivalent for everything: the assembly tree and inspector work without touching the canvas.

### Search symptoms and diagnose

- Unified fuzzy search over **issues, guides and parts** with prefix matching, edit-distance tolerance and a small reviewed synonym map (`mech`, `brifter`, `tyre`, `squeeling`, etc.).
- `Ctrl+K` / `⌘K` opens the search dialog from anywhere. Arrow keys navigate, Enter opens, Esc closes.
- Search results are grouped as Guided checks, Repair guides and Parts. OR-expansion is relative-score filtered, and a symptom check in the top hits also brings in its related parts.
- **Guided checks** ask one narrowing question at a time, keep a visible answer trail, and filter authored causes. They never claim certainty, never display invented probabilities, and show an honest “No common pattern matches” state for contradictory answers. Answers can be changed or reset.
- Each possible cause links to the relevant part on the bike and, where one exists, to the illustrated guide.

### Repair library

- Library overview with coverage stats, guide cards and symptom cards.
- Dedicated guide reader with applicability, difficulty/time, original diagrams (click to enlarge), safety warnings, tools/consumables/prerequisites, numbered steps, step warnings, sources with access dates, and previous/next navigation.
- Part inspector tabs: **Overview / Issues / Repairs / Specs**; unavailable guides are honestly marked “No guide yet”.
- Responsive bottom-sheet inspector, component drawer and stacked library on phones.

### Resilience and accessibility

- If WebGL is unavailable or the model fails to start, the 3D stage shows a recovery panel while the component list, search, library and guides remain usable.
- Semantic landmarks, native buttons, tabs, dialogs, focus-visible rings, keyboard shortcuts, labelled controls, live regions where appropriate and `prefers-reduced-motion` handling.
- No analytics, cookies, accounts or third-party runtime requests. Everything needed at runtime is local.

---

## Current content status (MVP)

This is deliberately a **growing library**, not a claim to have documented every modern road bike part.

| Content | Count | Notes |
|---|---|---|
| Selectable parts | 16 | One reference build, representative geometry |
| Symptom checks | 6 | Brake squeal, gear skipping, pedal click/creak, wheel rub, headset play, chain wear/noise |
| Illustrated guides | 3 | Thru-axle wheel removal/refit; hydraulic disc brake pad inspection/replacement; chain wear check/replacement |
| Original SVG diagrams | 6 | Two per guide |
| Source documents | 7 | Shimano dealer manuals + Park Tool repair education |

### Reference build

- Modern carbon aero road frame with dropped seatstays (representative geometry)
- Integrated-style aero drop bar/stem cockpit
- Shimano 105 Di2-style groupset: ST-R7170 controls, BR-R7170 flat-mount hydraulic disc calipers, 12-speed rear derailleur, double chainset
- 700C tubeless-ready road wheels, 28 mm tyres, thru-axles, disc rotors on the non-drive side
- Hydraulic disc brakes with mineral oil

### Honest limits

- The 3D bike is an **original procedural model built in code**, not a licensed or CAD-exact model. Do not derive bearing sizes, tube dimensions, replacement-part fit or torque values from it. See `public/assets/models/README.md` for how to replace it with a licensed GLB later.
- Guides are written for the applicability stated in each guide. Always verify your exact component marking and the latest manufacturer instructions.
- Only three guides exist so far; parts without a guide show an explicit unavailable state and, where authored, related symptom checks and specs.
- Torque values that vary by frame/fork/component are intentionally left to the manufacturer’s documentation rather than guessed.
- There is no AI chatbot, user account, cloud save, offline service worker or multi-bike selector in this MVP.

---

## Sources and safety

Repair procedures and specifications are based on these documents (full links, notes and access dates are in `src/content/sources.json` and the in-app **About** dialog; all accessed 2026-12-26):

- **Shimano** — *Dealer’s Manual: Hydraulic Disc Brake (Shimano Hydraulic Mineral Oil) / Dual Control Lever (Di2)*, DM-RADBR10-08-ENG (covers BR-R7170 / ST-R7170; pad service limit 0.5 mm, rotor limit 1.5 mm, pad replacement, mineral-oil warnings)
- **Shimano** — *Dealer’s Manual: Rear Derailleur (Di2)*, DM-RARD010-07-ENG (RD-R7150 family; chain routing, chain length, B-screw, troubleshooting)
- **Shimano** — *Dealer’s Manual: Rear Derailleur*, RD-R7100, DM-RARD011-02-ENG
- **Park Tool** — *Wheel Removal and Installation*; *When to Replace a Worn Chain*; *CC-4 Chain Checker*; Repair Help library

Diagrams are original SVGs drawn for this project; no manufacturer artwork is copied or traced. VeloLab is independent and is not affiliated with, endorsed by or sponsored by Shimano, Park Tool or any bicycle manufacturer.

**Safety:** brakes, steering, wheels and carbon structures are safety-critical. If you are unsure, hear creaking, find damage or cannot achieve a specified torque, stop riding and consult a qualified mechanic.

---

## Project structure

```text
.
├── index.html                     Semantic shell, icon sprite, SVGs for controls, dialogs
├── src/
│   ├── main.js                    App bootstrap + lazy-loads the Three.js scene chunk
│   ├── content/
│   │   ├── assemblies.json        Assembly labels/order
│   │   ├── parts.json             16 part records with summaries, specs, search terms, source links
│   │   ├── issues.json            6 guided symptom checks (questions, cause rules, checks, warnings)
│   │   ├── guides.json            3 sourced repair guides (tools, steps, warnings, figures, sources)
│   │   ├── sources.json           Source catalogue with URL, publisher, access date, note
│   │   └── model-map.json         Node → part mapping, explosion vectors/distances, coordinates
│   ├── data/contentRepository.js  Read-only join/query layer over the content bundle
│   ├── search/
│   │   ├── search.js              MiniSearch index, synonyms, relative-score expansion
│   │   └── diagnosis.js           Pure question/cause filtering + answer rewind helpers
│   ├── scene/
│   │   ├── bikeModel.js           Original procedural Three.js bike (16 named groups)
│   │   ├── bikeScene.js           Renderer, lights, controls, picking, explosion, isolation, labels
│   │   └── explodeMath.js         Pure exploded-position math (unit tested)
│   ├── state/store.js             Tiny observable store (no framework)
│   ├── ui/
│   │   ├── app.js                 Rendering + event delegation for tree/inspector/library/search
│   │   ├── guideView.js           Guide article/card/figure/source markup
│   │   ├── diagnosisView.js       Guided question/result markup
│   │   └── helpers.js             Escaping, icons, dates, warning cards
│   ├── styles/                    tokens / layout / components / responsive CSS
│   └── utils/assetUrl.js          Base-path-safe asset URL helper
├── public/
│   ├── .nojekyll                  Tells GitHub Pages to serve files starting with underscores too
│   ├── favicon.svg
│   └── assets/
│       ├── diagrams/              6 original SVG repair diagrams + authoring README
│       └── models/README.md       Model provenance and GLB replacement notes
├── scripts/
│   ├── validate-content.mjs       Build-time content/schema/reference/diagram checks
│   └── serve-dist.mjs             Static server for project-subpath testing
├── tests/
│   ├── unit/                      Vitest suites (30 tests)
│   └── e2e/                       Playwright suites (7 browser tests incl. mobile + subpath)
├── .github/workflows/deploy.yml   GitHub Pages build/deploy workflow
├── vite.config.js
├── playwright.config.js
└── package.json
```

### How the 3D selection/explosion mapping works

`src/scene/bikeModel.js` builds 16 top-level `THREE.Group`s named by stable part IDs; every mesh carries `userData.partId`. `src/content/model-map.json` associates each node/part with an explosion direction (unit vector) and distance (metres). On explosion, the scene computes `original + direction × distance × amount` from the **stored original position** (`explodeMath.js`), never from the current position. That makes repeated slider moves safe and 0% exact.

The registry is model-agnostic: if a licensed GLB replaces the procedural bike later, keep the same `partId`s and update `nodeName`s in `model-map.json`. The repair library, search and UI need no changes.

---

## Adding or updating repair content

1. **Research first.** Prefer the exact component manufacturer’s current dealer/service manual, then frame/wheel maker documentation, then established repair education sources (e.g. Park Tool). Record the source in `src/content/sources.json` with a real URL and access date. Never invent torque values, specs, compatibility or probabilities.
2. **Add or edit the part(s)** in `src/content/parts.json`. Specs must state the variant they apply to.
3. **Create original SVG diagram(s)** in `public/assets/diagrams/` following that folder’s README. Include `<title>` and `<desc>`, keep text inside panels, no scripts/remote resources/raster copies.
4. **Write the guide** in `src/content/guides.json` with applicability, tools, consumables, prerequisites, warnings, hero + optional step figures, steps, source IDs and last-reviewed date. Status `"reviewed"` is required for production.
5. **Link symptoms** in `src/content/issues.json`: every cause must name an existing `partId` already in the issue’s `partIds`; every question option must reference valid `causeIds`; every cause must be reachable from each question; optional `guideId` must include that cause’s `partId`.
6. **Link it on the model** if adding a new selectable part: add a group in `bikeModel.js` and an entry in `model-map.json` (or update GLB node names). Adjust `explodeDirection` / `explodeDistance`.
7. **Test it:**
   ```bash
   npm run validate:content
   npm run test:unit
   npm run test:e2e
   npm run build
   ```
   Add/update unit and browser tests when behaviour changes.
8. **Commit and push** (see Git workflow below).

The validation script fails on duplicate IDs, unknown references, missing non-empty fields, unreachable causes, missing diagram files, diagrams without `<title>`/`<desc>`, scripts in SVGs, placeholder filler wording, invalid model-map vectors/distances, unreviewed production content, etc. Source dates/notes and diagram rules are documented in `public/assets/diagrams/README.md`.

### Search tuning

- Add reviewed vocabulary to `SYNONYMS` in `src/search/search.js` only with a matching test.
- Indexed fields are weighted: title 5.0, symptoms/terms 3.2, search terms 2.4, summary 1.4, body 1.0; strict AND first, then a relative-score-filtered OR expansion (needs <4 strict hits), and context expansion for a top-ranked symptom check.
- All diagnostics logic is deterministic and local; there is no external model call.

---

## GitHub Pages deployment

A ready workflow lives at `.github/workflows/deploy.yml`. On every push to `main` (and by manual dispatch) it:

1. checks out the repo and sets up Node from `.nvmrc`;
2. runs `npm ci`;
3. runs `npm run validate:content` and `npm run test:unit`;
4. builds the static site into `dist/` with Vite (`base: './'`, so the build works at a project URL such as `https://USERNAME.github.io/REPOSITORY/` as well as a user site);
5. uploads `dist/` with `actions/upload-pages-artifact` and deploys with `actions/deploy-pages`.

One-time repository setup on GitHub:

1. Create an empty repository on GitHub and push this project’s `main` branch to it:
   ```bash
   git remote add github https://github.com/YOUR-USER/YOUR-REPO.git
   git push -u github main
   ```
2. In the GitHub repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Wait for the **Deploy to GitHub Pages** workflow to finish; the site URL is shown in the workflow’s deploy job and under Settings → Pages.
4. Verify the live URL (not just localhost): the lazy Three.js chunk, all six SVG diagrams and the favicon should load from `/YOUR-REPO/assets/...` with no 404s or console errors. The Playwright `subpath.spec.js` test verifies exactly this relative-path behaviour locally against `npm run preview:subpath`.

The browser end-to-end suite is intentionally not part of the minimal deploy workflow (it needs Chromium); run it locally or add a separate CI job with `npx playwright install --with-deps chromium`. A custom domain can be added later under Settings → Pages without code changes.

### Local bare-repository workflow

This project is also backed up to a local bare repository at `D:\Cameron\Repos\velolab.git` using remote `origin`:

```bash
git push origin main
```

---

## Git workflow

- Working branch: `main`.
- Remote `origin`: `D:\Cameron\Repos\velolab.git` (local bare source of truth).
- Add `github` as a second remote when you are ready to deploy to GitHub Pages.
- `.gitignore` excludes `node_modules/`, `dist/`, Playwright reports/artifacts and local temp files.
- Commit in small verified steps and push after each meaningful change.

---

## Technical notes

- **Stack:** Vanilla ES modules, CSS custom properties, Three.js (`WebGLRenderer`, `OrbitControls`, `RoomEnvironment`, `RoundedBoxGeometry`), MiniSearch, Vite, Vitest, Playwright.
- **Bundle:** Three.js + the bike model are lazy-loaded in a separate chunk (`bikeScene-*.js`, ~572 kB raw / ~148 kB gzip) so the UI shell, library and search are interactive first (~146 kB raw JS / ~41 kB gzip initial plus CSS).
- **Rendering:** capped pixel ratio (≤1.75), 2048 shadow map, procedural carbon weave bump texture generated locally, no external HDRs/textures/fonts. `prefers-reduced-motion` disables camera/explosion tweening and CSS transitions.
- **Persistence:** none required; all state is in memory and resets on reload.
- **Licence:** no licence has been chosen for the application code yet. All 3D geometry and diagrams are original project work; source facts belong to their cited publishers. Before distributing broadly, add your preferred licence and review third-party attribution requirements.

---

## Roadmap / next content

Good next additions, one component family at a time:

1. **Cockpit & headset** — stem/headset preload inspection for carbon steerers, handlebar tape replacement.
2. **Hydraulic brakes (system)** — rotor checking/truing limits and when to refer for a mineral-oil bleed.
3. **Drivetrain** — Di2 charging/firmware checks, rear derailleur B-screw/clutch and front derailleur setup guides.
4. **Wheels/tyres** — tyre pressure/tubeless setup, spoke tension and truing checks, thru-axle servicing.
5. **Frameset safety** — post-impact inspection checklist and seatpost assembly compound/clamp torque guide.
6. Replace the procedural bike with a detailed licensed GLB while preserving part IDs and the model-map contract.

Each new guide needs the research → original SVG → validation → tests → commit loop described above.
