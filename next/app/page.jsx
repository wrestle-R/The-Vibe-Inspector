import Image from 'next/image';
import { sitePath } from '../site-path.js';
import { DialogButton, ShowcaseDialogs } from './showcase.jsx';
import { Download } from './download.jsx';

function Crest() {
  return (
    <svg className="crest" viewBox="0 0 42 48" fill="none" aria-hidden="true">
      <path d="M21 2C16 6 8 8 3 8v13c0 12 8 20 18 25 10-5 18-13 18-25V8c-6 0-13-2-18-6Z" stroke="currentColor" strokeWidth="2" />
      <path d="M7 12v9c0 8 5 15 14 20 9-5 14-12 14-20v-9" stroke="currentColor" opacity=".55" />
      <path d="M21 8c1 10 3 12 12 14-9 1-11 4-12 14-2-10-3-13-12-14 9-2 10-4 12-14Z" fill="currentColor" />
      <path d="m21 17 2 5-2 5-2-5Z" fill="#142439" />
      <circle cx="13" cy="14" r="1.25" fill="currentColor" /><circle cx="29" cy="14" r="1.25" fill="currentColor" />
    </svg>
  );
}

export default function Home() {
  return (
    <div className="scene">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header wrap">
        <a className="wordmark" href={sitePath()}><Crest />Trial of Seven Vibes</a>
        <nav aria-label="Main">
          <DialogButton id="install">Install guide</DialogButton>
          <a href="https://github.com/wrestle-R/The-Vibe-Inspector">GitHub <span aria-hidden="true">↗</span></a>
        </nav>
      </header>

      <main id="main" className="hero wrap">
        <div className="hero-copy" data-enter="">
          <h1>I sent a knight.<br /><em>He has notes.</em></h1>
          <p>Sir Duncan the Critic checks a webpage for seven design clichés and scores it out of 100. His horse has opinions too.</p>
          <div className="hero-actions">
            <Download browser="Firefox" />
            <Download browser="Chrome" />
          </div>
          <DialogButton id="demo" className="demo-link">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10 7.8v8.4l6.6-4.2Z" fill="currentColor" />
            </svg>
            Try a sample scan
          </DialogButton>
        </div>
        <div className="company">
          <div className="moon" aria-hidden="true" />
          <Image className="travellers" src={sitePath('assets/travellers.webp')} width={1254} height={1254}
            alt="Egg reads the report while Sir Duncan and Nitpick peer over his shoulder." loading="eager" decoding="sync" />
          <div className="motes" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
        </div>
      </main>

      <footer className="site-footer wrap">
        <span>
          <svg width="16" height="18" viewBox="0 0 16 18" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <rect x="2" y="7" width="12" height="9" rx="2" />
            <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M8 10v3" />
          </svg>
          Scans stay in your browser
        </span>
        <a href="https://russel.is-a.dev/">Made by Russel Daniel Paul <span aria-hidden="true">↗</span></a>
      </footer>
      <ShowcaseDialogs />
    </div>
  );
}
