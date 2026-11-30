# Midnight Racer

**Own the night. Rule the road.**

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![HTML5 Canvas](https://img.shields.io/badge/Renderer-HTML5%20Canvas-00A9B9)
![License MIT](https://img.shields.io/badge/License-MIT-8B5CF6)

Midnight Racer is an original single-player arcade racer. Drive a neon city circuit, skim through traffic on a desert highway, or tune a car for a snowy mountain run. The game runs in a modern browser on desktop or mobile.

**[Play in your browser](https://adarshprabhu31.github.io/midnight-racer/)** · [Download the prebuilt game](https://github.com/adarshprabhu31/midnight-racer/releases/latest)

![Midnight Racer at the main menu](docs/screenshots/home.png)

[Desktop race capture](docs/screenshots/race.png) · [Portrait touch capture](docs/screenshots/mobile.png)

## Play locally

The release ZIP contains a prebuilt copy. Extract it, open a terminal inside `midnight-racer` and run this with Node installed.

```sh
node scripts/serve-build.mjs
```

Open [the local game](http://127.0.0.1:4173/midnight-racer/). Use **Play → Quick Race → Start race** for your first drive. Press **Ctrl+C** in the terminal to stop the preview.

To develop from source, install Node 22.13+ on the Node 22 LTS line or Node 24+. In the project folder run the locked install, then Vite.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. A fresh dependency resolution can be run with `npm install`.

## Modes and content

| Mode                | Objective                                                                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Quick Race**      | Choose an owned car, a circuit, weather, difficulty, rivals and lap count.                                                                            |
| **Career**          | Win bronze or better to advance through 20 events, including AI races, time trials and drift rounds. The roster requirements rise over four chapters. |
| **Endless Highway** | Survive denser traffic and improve your distance and score. The pause menu can end a run and bank results.                                            |
| **Time Attack**     | Beat the medal times, reach checkpoints for extra time and race a sampled personal-best ghost.                                                        |
| **Drift Challenge** | Link controlled slides and bank points before the timer expires.                                                                                      |

Drive eight fictional cars across six circuits. Earn credits to buy cars and upgrade the engine, transmission, tires, brakes, turbo, nitro and suspension. Tune paint, wheels, decals, underglow and exhaust. Collect 29 achievements and complete a deterministic daily objective. Personal records, daily rewards and progress live in your browser.

## Controls

| Action            | Default keyboard         |
| ----------------- | ------------------------ |
| Accelerate        | W / ↑                    |
| Brake             | S / ↓                    |
| Steer             | A / D or ← / →           |
| Drift / handbrake | Space                    |
| Nitro             | Shift while accelerating |
| Pause / resume    | Escape                   |
| Mute              | M                        |
| Restart request   | R                        |

Touch devices show steering, throttle, brake, nitro and drift buttons. Hold multiple buttons together. Both orientations work. Landscape offers more road width. Settings provide key remapping, adjustable touch size and opacity, left-handed placement, auto-acceleration, reduced motion, a camera shake toggle, sound mixer and HUD scale.

## Save and offline behavior

The game saves completed sessions, settings and garage changes to LocalStorage. Settings can export or import a validated JSON save or reset progress with confirmation. Saves are browser-local. Keep a JSON backup before clearing browser data or changing website origins.

The production build has an installable manifest and a content-versioned service worker. Use HTTPS or localhost and open the game once while connected. After the worker caches the complete release, the same URL can be reopened offline. Use Vite's production preview or the included build server for offline testing.

## Development and verification

| Command                  | Purpose                                                          |
| ------------------------ | ---------------------------------------------------------------- |
| `npm install` / `npm ci` | Resolve dependencies or install the exact lockfile.              |
| `npm run dev`            | Start Vite with hot reload.                                      |
| `npm run build`          | Type-check and generate a static, offline-ready `dist/`.         |
| `npm run preview`        | Preview the production build locally.                            |
| `npm run test`           | Run Vitest unit and integration tests.                           |
| `npm run test:e2e`       | Run Playwright against the built game on a repository-style URL. |
| `npm run lint`           | Run ESLint.                                                      |
| `npm run typecheck`      | Run TypeScript with strict settings.                             |
| `npm run format`         | Format project files with Prettier.                              |

Install Playwright browser support on your machine, then build before running the suite. `MR_BROWSER` accepts `chromium`, `mobile`, `firefox` or `webkit`. Windows PowerShell users can set the variable with `$env:MR_BROWSER="mobile"`.

```sh
npx playwright install --with-deps
npm run build
npm run test:e2e
MR_BROWSER=mobile npm run test:e2e
```

See the [test report](docs/TEST_REPORT.md) for actual results, environment limits, measured frame intervals and commands used to capture screenshots.

## Architecture

```text
src/
  core/         Fixed-step loop, race rules, mode setup and traffic AI
  data/         Vehicles, track palettes, career events and achievements
  physics/      Driving, grip, damage, drifting and nitro
  tracks/       Deterministic road segments and checkpoints
  rendering/    Canvas road, perspective sprites and original art
  systems/      Input, audio, settings, weather, progression and persistence
  ui/           Game screens, race HUD, garage and accessible dialogs
  styles/       Responsive layouts and visual system
tests/          Unit, integration and production browser coverage
public/         PWA manifest, icons and favicon
scripts/        Build-time cache, local preview and browser capture
docs/           Architecture, design, implementation status and QA
.github/        CI and manual Pages workflow
```

The runtime uses TypeScript, Canvas, the Web Audio API and standard HTML/CSS. A fixed 60 Hz simulation is independent of browser rendering. Visual quality limits device pixel ratio, view distance and effects. Traffic and particles use capped pools. Backgrounds and repeated vehicle sprites are cached. See [architecture](docs/ARCHITECTURE.md) and [game design](docs/GAME_DESIGN.md).

## GitHub and deployment

### Upload the source and milestone history

The ZIP includes `midnight-racer-history.bundle`. From the directory containing that file, clone it into a fresh directory. On GitHub, create an empty repository named `midnight-racer` with the visibility you want. Keep it private until you choose to publish. Substitute your username below.

```sh
git clone midnight-racer-history.bundle midnight-racer-git
cd midnight-racer-git
git remote set-url origin https://github.com/YOUR-USERNAME/midnight-racer.git
git push -u origin main
git push origin --tags
```

### GitHub Pages

1. After approving publication, open **Settings → Pages** in your GitHub repository and set **Source** to **GitHub Actions**. GitHub Free offers Pages for public repositories. Check your plan's visibility options if the source must stay private.
2. Open **Actions → Deploy to GitHub Pages → Run workflow** and select `main`. A push runs CI. Publication requires this manual workflow.
3. Open the deployment URL shown in the successful workflow run. Check the title screen, one Quick Race and an offline reload. Add the verified URL to the live demo line above.

Builds use relative asset and service worker paths, so project pages can serve them from the repository subdirectory. [GitHub Pages workflow instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

### Other static hosting

Run `npm run build` and upload `dist/` with [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) or [Netlify Drop](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/). Review the current [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) and [Netlify plan terms](https://www.netlify.com/pricing/) before publishing.

## Limitations and roadmap

- Racing is forward-only with automatic collision recovery. There are no reverse objectives.
- Ghosts replay sampled lap positions. Weather transitions smooth grip, visibility and precipitation, with a discrete sky palette change.
- Physical phone play, iOS Safari, and Firefox audio output remain to be validated. See the test report for the WebKit launch blocker and the Firefox audio probe.
- Future work includes physical-device QA and audio mixing, a full career balance play-through, and optional gamepad controls.

## License and assets

The project code, original vector icons, procedural art and synthesized audio are covered by the [MIT license](LICENSE). The game ships with original assets and system fonts. It uses no external asset URL during playback.
