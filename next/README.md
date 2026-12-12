# Trial of Seven Vibes website

The Next.js site has a sample scan and a stage for Duncan and Nitpick. The sample uses the same popup and scoring code as the Firefox add-on. It scores a fixture, so visitors can try it without granting access to a tab.

Run these commands from this directory with Node.js 24 and Python 3.10 or later.

    npm ci
    npm run dev

Open http://localhost:3000. To build the static files in `out/`, run `npm run build`. The build copies the sample popup into `public/popup/` and packages the current extension for the download button.

GitHub Actions deploys the export to GitHub Pages after changes to the site or extension reach `main`. The build takes its URL prefix from Pages, so asset and download links work under the repository path and on a custom domain.
