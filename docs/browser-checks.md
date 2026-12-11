# Browser checks

## Installed add-on

Use a local geckodriver with system access enabled for the isolated test profile. The script installs the archive temporarily, opens the real toolbar popup, runs two local pages through the scanner, checks clipboard success, and verifies that Firefox Settings is blocked.

    python3 scripts/package.py
    geckodriver --allow-system-access --port 4444

In a second terminal in the same workspace:

    python3 scripts/verify-addon.py

If geckodriver cannot discover Firefox, use `--firefox /path/to/firefox`. The test saves native screenshots to `artifacts/native/`.

## Layout and state checks

Install Playwright and its Firefox browser if they are not already available:

    npm install --no-save --package-lock=false playwright
    npx playwright install firefox

Then run:

    node scripts/verify-popup.mjs

The script runs the scoring collector on real HTML fixtures. It then renders the popup in Firefox with controlled WebExtension API responses to capture loading, errors, and responsive states. The clipboard double verifies the report contents, while the installed add-on check exercises Firefox's real clipboard. The screenshots go to `artifacts/latest/` by default.
