# Test report

## Results

| Run                                   | Passed | Failed | Skipped | Coverage                                                                                                                                                                                                      |
| ------------------------------------- | -----: | -----: | ------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vitest                                |     19 |      0 |       0 | Fixed stepping, driving and regaining grip, collisions, close passes, nitro, track seeds, weather, rival progress, all mode lifecycles, career drift, rewards, garage, daily objectives, saves and migration. |
| Playwright Chromium desktop           |      7 |      0 |       2 | Production route, Canvas pixels, keyboard, menus, pause/restart, records, settings, garage, Web Audio and offline. Touch cases are assigned to the mobile project.                                            |
| Playwright Chromium Pixel 7 emulation |      9 |      0 |       0 | The above plus concurrent trusted touch input, pointer cancellation, narrow portrait and landscape layouts.                                                                                                   |
| Playwright Firefox desktop            |      6 |      0 |       3 | Gameplay, settings, saves, garage and offline. Two touch cases are assigned to mobile. A native Firefox AudioContext could not resume on this host, so audio output was skipped after that control probe.     |
| Playwright WebKit smoke attempt       |      0 |      1 |       0 | The browser process failed before navigation because the host lacks GTK 4, Graphene, HarfBuzz ICU, Manette, Hyphen and GLES libraries. Other WebKit cases were left unrun.                                    |

Lint, strict TypeScript, locked installation, and the production build passed. Browser checks served the built assets at `/midnight-racer/` to match a GitHub Pages project URL. The main play-through check reported no uncaught page errors or error-level console messages in the browsers that launched. Offline checks waited for a controlling service worker before disabling the browser network and reloading.

The Chromium CDN returned HTTP 403 during the standard Playwright browser installation. The test runtime used Chromium 158.0.8127.0 provisioned from `@sparticuz/chromium` outside the project. Playwright's Firefox download and launch succeeded. The initial Firefox audio run failed on a suspended context. A test using a bare native AudioContext under a trusted browser gesture reproduced the behavior, with and without a locally configured ALSA null sink. Chromium's tests verified that audio initialization waits for a user gesture and that the synth schedules oscillator notes.

## Commands executed

```sh
npm install --fetch-retries=1 --fetch-timeout=25000
npm ci
npm run format
npm run lint
npm run typecheck
npm run test
npm run build
npx playwright install chromium firefox webkit
npx playwright install firefox
npx playwright install webkit
MR_CHROMIUM_PATH=/tmp/chromium npm run test:e2e
MR_BROWSER=mobile MR_CHROMIUM_PATH=/tmp/chromium npm run test:e2e
MR_BROWSER=firefox npm run test:e2e
MR_BROWSER=webkit npm run test:e2e -- --grep 'production route'
MR_CHROMIUM_PATH=/tmp/chromium node scripts/capture.mjs
```

The standard browser downloads used shorter connection timeouts on some attempts. The Chromium path above is specific to the validation host. Use the matching browser binary installed by Playwright when it is available.

## Frame timing

Headless Chromium 158.0.8127.0 on Linux x64 6.18.57 with an AMD EPYC 7763 host CPU. The capture sampled 240 consecutive `requestAnimationFrame` intervals during active Quick Race with Auto graphics for each viewport.

| Profile                  | CSS viewport |     Mean |   Median | 95th percentile | Intervals above 25 ms |
| ------------------------ | ------------ | -------: | -------: | --------------: | --------------------: |
| Desktop, rain            | 1440 × 900   | 16.74 ms | 16.70 ms |        16.80 ms |                     1 |
| Pixel 7 emulation, clear | 412 × 839    | 16.67 ms | 16.70 ms |        16.80 ms |                     0 |

This is a short browser frame-callback sample. Actual display performance and battery usage on physical Android and iOS devices remain unmeasured.

## Gameplay captures

- [Main menu](screenshots/home.png)
- [Rain and nitro on desktop](screenshots/race.png)
- [Portrait gameplay with accelerator held](screenshots/mobile.png)

## GitHub Pages release verification

The manual [GitHub Pages workflow](https://github.com/adarshprabhu31/midnight-racer/actions/runs/46364021972) passed lint, type checking, unit and integration tests, and the production build. A Chrome smoke test opened the public site, started a Quick Race, and verified that the accelerator increased speed. The public ZIP download returned HTTP 200.

## Remaining validation

- Run WebKit on a host with the required packages and exercise physical iOS and Android touch, browser interruptions, installation and audio output.
- Audibly validate mixing across different speakers and headphones. Current audio validation observes browser context state and node scheduling.
- The deterministic tests cover mode lifecycles and opening career progression. A human play-through of all twenty career events and long-duration play are still needed for broader balance feedback.
