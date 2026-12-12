# Browser checks

## Installed add-on

Use a local geckodriver with system access enabled for the isolated test profile. The script installs the archive temporarily, opens the real toolbar popup, runs the plain, marketing, and layout-only pages through the scanner, checks clipboard success, checks that the Duncan switch persists across popup openings, and verifies that Firefox Settings is blocked.

    python3 scripts/package.py
    MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1 geckodriver --allow-system-access --port 4444

In a second terminal in the same workspace:

    python3 scripts/verify-addon.py

If geckodriver cannot discover Firefox, use `--firefox /path/to/firefox`. Use the optional `--upgrade-from /path/to/previous.zip` to check that the toolbar name updates and the Duncan setting survives an in-place upgrade. Pass `--check-site` after building the website to verify the landing-page Easter egg in the installed add-on. The test saves native screenshots to `artifacts/native/`.

Pass `--check-companion` to verify that Duncan appears before opening the popup, reacts to a pointer click, leaves room when a panel opens, hides behind a modal, and returns when the modal closes. The check narrows the available gutter to 58 pixels and then 20 pixels, verifying that he shrinks, hides, and returns to his original size when the gutter reopens. It also verifies that clicks outside Duncan reach the page and that **Show Duncan** removes him.

Use `--firefox /path/to/zen-bin` to run the same toolbar checks in an isolated Zen profile. Add `--record-jump` with `--check-companion` to capture his hop when the corner fills up.

## Duncan and Nitpick

Run `node scripts/verify-rig.mjs` with Playwright Firefox installed. It checks that the characters use CSS shapes, each animated joint moves, boots and hooves follow their intended contact paths, and both boots clear the ground during the jump. It also checks that single plays settle, loops meet smoothly, reduced motion shows a still pose, and the comparison fits at 320 CSS pixels. Add `--record` to save the walk and jump as `artifacts/rig/playback.webm`. Open `artifacts/rig/preview.html` for the original art beside the live CSS animations.

The joint positions and secondary movements are in `extension/rig.css`. Foot contact timing and joint angles come from `scripts/generate-gaits.py`. To re-trace the source poses with Pillow and vtracer 1.0 installed, run `python3 scripts/trace-rig.py`.

Duncan uses a shared folded-arm torso for standing, walking, and jumping, with brown glove overlays that follow the torso. The rig check compares that drawing to the standing pose through twelve phases of each motion and rejects separate moving arm or hand joints. It also projects both knee centers against the actual garment paint paths in 120 phases per motion to check coverage. The on-page companion adds a separate shield layer on tap. The website sample reuses that companion and checks the block, recovery, and reduced-motion pose.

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

    npm --prefix next ci
    npm run build:site
    cd next
    npx playwright install firefox chromium
    npm test -- ../artifacts/site

The checks cover eleven viewport widths, downloads, install instructions, reduced motion, keyboard dismissal, and the sample popup. Screenshots go to `artifacts/site/`.

## Older websites

The historical corpus runs the packaged add-on on public pages in a fresh Firefox profile. It saves the observed verdict, score, clue counts, destination URL, and page title to the output directory. Navigation failures are listed separately.

    python3 scripts/verify-addon.py --legacy-corpus tests/fixtures/legacy-pages.json --quiet-verdict "Case dismissed"

Use the optional --archive path to compare an earlier ZIP. See the [recorded run](pre-ai-results.md).

## Eyes and clothing

`extension/costume-art.js` contains Duncan’s knotted cloak, folded leather gloves, mail sleeves, slate tunic, and braided belt. CSS mail rings live in `extension/rig.css`. The lower garment gathers over the leading knee, with a separate fold following the near leg. In Gallop and Joust, the mail sleeve rotates with the arm under a knotted mantle. The cloak trails behind the rider while the lower tunic stays on the saddle. Check the shoulder when the arm is level and the saddle as Duncan rises. Check that both eyes stay inside the narrow visor slit in the rig preview.

The shoe paths in `costume-art.js` use compact lace-up leather uppers with separate steel ankle guards. Their heel/toe contact coordinates match `MOTION_LEGS` in `scripts/generate-gaits.py` and the rendered gait checks. The folded-arm hop uses a smaller flight arc and matches vertical body velocity at push-off and landing before easing back to standing.
