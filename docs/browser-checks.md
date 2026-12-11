# Browser checks

## Installed add-on

Use a local geckodriver with system access enabled for the isolated test profile. The script installs the archive temporarily, opens the real toolbar popup, runs the plain, marketing, and layout-only pages through the scanner, checks clipboard success, checks that the Duncan switch persists across popup openings, and verifies that Firefox Settings is blocked.

    python3 scripts/package.py
    geckodriver --allow-system-access --port 4444

In a second terminal in the same workspace:

    python3 scripts/verify-addon.py

If geckodriver cannot discover Firefox, use `--firefox /path/to/firefox`. Use the optional `--upgrade-from /path/to/previous.zip` to check that the toolbar name updates and the Duncan setting survives an in-place upgrade. Pass `--check-site` after building the website to verify the landing-page Easter egg in the installed add-on. The test saves native screenshots to `artifacts/native/`.

## Layout and state checks

Install Playwright and its Firefox browser if they are not already available:

    npm install --no-save --package-lock=false playwright
    npx playwright install firefox

Then run:

    node scripts/verify-popup.mjs

The script runs the scoring collector on real HTML fixtures. It then renders the popup in Firefox with controlled WebExtension API responses to capture loading, errors, and responsive states. The clipboard double verifies the report contents, while the installed add-on check exercises Firefox's real clipboard. The screenshots go to `artifacts/latest/` by default.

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
