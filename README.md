# The Vibe Inspector

I sent a knight to inspect websites. He came back with a score and some opinions.

- **Sir Duncan the Critic** looks at the layout, reads the copy, and gives the verdict.
- **Nitpick** is his armored horse. He has questions about the gradients.

Leave **Show Duncan** on and he’ll find an empty spot on the page after a scan. If something takes his spot, he’ll hop aside or duck out.

The Firefox add-on is **Trial of Seven Vibes**. Open **about:debugging** in Firefox, choose **This Firefox**, then **Load Temporary Add-on** and select [the manifest](extension/manifest.json).

[Popup screenshot](docs/firefox-popup.png) · [Scoring test plan](docs/scoring-test-plan.md) · [Older pages tested](docs/pre-ai-results.md)

[Try the sample scan](https://wrestle-r.github.io/The-Vibe-Inspector/) or run the [Next.js site](next/) locally.

    npm --prefix next ci
    npm --prefix next run dev

The unsigned Firefox ZIP is built into `dist/` by `python3 scripts/package.py`. See the [browser checks](docs/browser-checks.md) for the real toolbar tests.
