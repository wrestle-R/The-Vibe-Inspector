# Browser checks

## Installed add-on

Use a local geckodriver with system access enabled for the isolated test profile. The script installs the archive temporarily, opens the real toolbar popup, runs the plain, marketing, and layout-only pages through the scanner, checks clipboard success, checks that the Duncan switch persists across popup openings, and verifies that Firefox Settings is blocked.

    python3 scripts/package.py
    geckodriver --allow-system-access --port 4444

In a second terminal in the same workspace:

    python3 scripts/verify-addon.py

If geckodriver cannot discover Firefox, use `--firefox /path/to/firefox`. Use the optional `--upgrade-from /path/to/previous.zip` to check that the toolbar name updates and the Duncan setting survives an in-place upgrade. Pass `--check-site` after building the website to verify the landing-page Easter egg in the installed add-on. The test saves native screenshots to `artifacts/native/`.

Pass `--check-companion` to verify that Duncan appears after a scan, leaves room when a panel opens, hides behind a modal, and returns when the modal closes. It also verifies that he leaves pointer input available to the page and that **Show Duncan** removes him.

Use `--firefox /path/to/zen-bin` to run the same toolbar checks in an isolated Zen profile. Add `--record-portraits` with `--check-companion` to sample the shield block, joust, and speech in the toolbar popup.

## Duncan and Nitpick

Run `node scripts/verify-rig.mjs` with Playwright Firefox installed. It checks that the characters use CSS shapes, each animated joint moves, boots and hooves follow their intended contact paths, and both boots clear the ground during the jump. It also checks that single plays settle, loops meet smoothly, reduced motion shows a still pose, and the comparison fits at 320 CSS pixels. Add `--record` to save the walk, jump, sword swing, and shield block as `artifacts/rig/playback.webm`. Open `artifacts/rig/preview.html` for the original art beside the live CSS animations.

The joint positions and secondary movements are in `extension/rig.css`. Foot contact timing and joint angles come from `scripts/generate-gaits.py`. To re-trace the source poses with Pillow and vtracer 1.0 installed, run `python3 scripts/trace-rig.py`.

The walking and jumping glove contours are traced separately from the hanging and open-palm drawings on `artwork/duncan-25/02-reactions.png`. Run `python3 scripts/trace-hands.py` with Pillow and vtracer 1.0 to regenerate `extension/hand-art.js`. Brown leather and darker cel shading match Duncan's boots and straps, and the gloves sit behind the existing cuff rims. The standing hands and lance grip use matching color overlays on their original contours. To check a hand-only revision against a saved self-contained rig preview, run `node scripts/verify-hand-isolation.mjs /path/to/before/preview.html /path/to/after/preview.html`. This compares the exact non-hand geometry and paint in 21 poses, checks rendered differences with the hands hidden, and probes both wrist joins in the 15 walking and jumping poses. A revision that also changes the sword glove or adds standing-hand overlays needs a baseline with those same intentional changes.

The comparison has an in-place walk and the same four-step crossing used on the site. Check the latter against the floor as each boot takes weight, then check the jump at preparation, toe-off, and landing. The motion was authored against the walk and jump clips from [Carnegie Mellon](https://mocap.cs.cmu.edu/search.php?subjectnumber=16) and [Quaternius](https://quaternius.com/packs/universalanimationlibrary.html), with foot-contact ideas from [AnimStudio](https://github.com/Sheggyb/AnimStudio/blob/main/src/core/gait.js).

## Layout and state checks

Install Playwright and its Firefox browser if they are not already available:

    npm install --no-save --package-lock=false playwright
    npx playwright install firefox

Then run:

    node scripts/verify-popup.mjs

The script runs the scoring collector on real HTML fixtures. It then renders the popup in Firefox with controlled WebExtension API responses to capture loading, errors, and responsive states. The clipboard double verifies the report contents, while the installed add-on check exercises Firefox's real clipboard. The screenshots go to `artifacts/latest/` by default.

Compare scanner performance with `node scripts/bench-scan.mjs 718fc96`. It checks that both versions return the same clue counts on three fixtures, interleaves warm runs, and reports median and 95th-percentile timings.

## Website

Build the static output and run the website checks in Firefox and Chromium:

    python3 scripts/build-site.py
    npx playwright install firefox chromium
    node scripts/verify-site.mjs

The checks cover six viewport widths, downloads, install instructions, reduced motion, keyboard dismissal, and the sample popup. Screenshots go to `artifacts/site/`.

## Older websites

The historical corpus runs the packaged add-on on public pages in a fresh Firefox profile. It saves the observed verdict, score, clue counts, destination URL, and page title to the output directory. Navigation failures are listed separately.

    python3 scripts/verify-addon.py --legacy-corpus tests/fixtures/legacy-pages.json --quiet-verdict "Case dismissed"

Use the optional --archive path to compare an earlier ZIP. See the [recorded run](pre-ai-results.md).
