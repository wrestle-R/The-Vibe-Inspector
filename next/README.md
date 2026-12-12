# Trial of Seven Vibes website

The Next.js site has a sample scan and a stage for Duncan and Nitpick. The sample uses the same popup and scoring code as the Firefox add-on. It scores a fixture, so visitors can try it without granting access to a tab.

Run these commands from this directory with Node.js 24 and Python 3.10 or later.

    npm ci
    npm run dev

Open http://localhost:3000. To build the static files in `out/`, run `npm run build`. The build copies the sample popup into `public/popup/` and packages the current extension for the download button.

Vercel builds the site from `main` and publishes it at https://trial-of-seven-vibes.vercel.app/. The Vercel project uses `next/` as its root and includes `extension/` and `scripts/package.py` from the repository for the demo and download.
