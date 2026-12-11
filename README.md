# Vibe Inspector

Duncan the knight inspects a webpage for vibe-coded design clichés. He spots patterns like gradients, frosted panels, matching card grids, and startup catchphrases. Then he gives the page a score, explains the clues, and delivers a roast.

![Duncan's verdict in the Firefox toolbar popup](docs/firefox-popup.png)

## Try it in Firefox

1. In Firefox desktop, open **This Firefox** at `about:debugging`.
2. Choose **Load Temporary Add-on** and select [extension/manifest.json](extension/manifest.json). You can also select the ZIP made by the build command below.
3. Open a website, find **Vibe Inspector** in the Extensions menu, and click **Inspect this page**. Open **Design clues** for the score breakdown, or click **Copy report**.

Firefox removes a temporary add-on when it restarts. [Mozilla's temporary installation guide](https://www.extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/)

The scan runs locally when you click. It samples the current page's visible design and short marketing text. The score is a joke based on common patterns and cannot establish whether AI built a page. Firefox blocks access to some protected pages.

## Build and test

Firefox desktop 140 or newer. The extension has no runtime dependencies.

    node --test
    python3 scripts/package.py

The build writes an unsigned ZIP to `dist/`. See [browser checks](docs/browser-checks.md) for native Firefox tests and screenshot generation. Duncan's generated character sheets are in [artwork/](artwork/README.md).
