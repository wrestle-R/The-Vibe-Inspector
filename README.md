# The Vibe Inspector

I sent a knight to inspect websites. He came back with a score and some opinions.

- **Sir Duncan the Critic** looks at the layout, reads the copy, and gives the verdict.
- **Nitpick** is his armored horse. He has questions about the gradients.

Leave **Show Duncan** on and he’ll find an empty spot on the page after a scan. If something takes his spot, he’ll hop aside or duck out.

The extension is **Trial of Seven Vibes**. In Firefox, open **about:debugging**, choose **This Firefox**, then **Load Temporary Add-on** and select [the manifest](extension/manifest.json).

For Chrome, extract the [Chrome ZIP](https://trial-of-seven-vibes.vercel.app/trial-of-seven-vibes-chrome.zip). Enable **Developer mode** at `chrome://extensions` and choose **Load unpacked** to open the extracted folder.

[Popup screenshot](docs/firefox-popup.png) · [Scoring test plan](docs/scoring-test-plan.md) · [Older pages tested](docs/pre-ai-results.md)

[Try the sample scan](https://trial-of-seven-vibes.vercel.app/) or run the [Next.js site](next/) locally.

    npm --prefix next ci
    npm --prefix next run dev

Run `python3 scripts/package.py` for Firefox or `python3 scripts/package.py --chrome` for Chrome. Both write to `dist/`. See the [browser checks](docs/browser-checks.md) for the real toolbar tests.
