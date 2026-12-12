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

function Portrait() {
  return (
    <DialogButton id="demo" className="portrait">
      <span className="picture">
        <Image className="travellers" src={sitePath('assets/verdict.webp')} width={1254} height={1254}
          alt="Open the sample scan that Duncan, Egg and Nitpick are reading" preload decoding="sync" />
        <svg className="scroll" viewBox="0 0 1254 1254" aria-hidden="true">
          <g transform="translate(508 965) rotate(-6)" fill="#602606">
            <text x="0" y="22" textAnchor="middle">71%</text>
            <path d="M-87 65Q-12 54 89 65Q19 60-87 70ZM-59 78Q-2 71 53 77Q-8 75-59 81Z" />
          </g>
        </svg>
        <span className="embers" aria-hidden="true"><i /><i /><i /><i /><i /></span>
      </span>
      <svg className="gilding" viewBox="0 0 500 500" fill="none" aria-hidden="true">
        <g stroke="currentColor">
          <path d="M-10 245a260 260 0 0 1 520 0v238l-26 27H16l-26-27Z" />
          <path d="M-6 245a256 256 0 0 1 512 0" opacity=".45" />
          <path d="M-17 209A271 271 0 0 1 185-17M315-17a271 271 0 0 1 202 226" opacity=".6" />
          <path d="M-10 428v82h82M428 510h82v-82M201 510h98" />
          <path d="M-10 451q0 59 59 59M451 510q59 0 59-59" />
          <path d="M-17 222v50M517 222v50" />
        </g>
        <path fill="currentColor" d="m-10 231 5 14-5 14-5-14zm520 0 5 14-5 14-5-14zM234 510l16-6 16 6-16 6zM-12 496l14 16h-14zm524 0-14 16h14z" />
      </svg>
      <span className="stars" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
    </DialogButton>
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
          <a href="https://github.com/wrestle-R/The-Vibe-Inspector">GitHub</a>
        </nav>
      </header>

      <main id="main" className="hero wrap">
        <div className="hero-copy" data-enter="">
          <h1>Put the web<br /><em>on trial.
            <svg className="flourish" viewBox="0 0 100 68" aria-hidden="true">
              <path d="M0 61Q40 54 61 28Q44 54 0 61Zm11 4Q45 60 61 40Q46 62 11 65Z" />
              <path d="M73 5Q74 25 92 27Q75 29 73 50Q69 29 54 27Q70 25 73 5ZM48 0Q49 10 56 11Q49 12 48 21Q47 12 40 11Q47 10 48 0Zm43 40Q92 48 99 49Q92 50 91 58Q90 50 83 49Q90 48 91 40Z" />
            </svg>
          </em></h1>
          <p>Sir Duncan the Critic scores websites out of 100 for seven design clichés. His horse disapproves of gradients.</p>
          <div className="hero-actions">
            <Download browser="Firefox" />
            <Download browser="Chrome" />
          </div>
          <DialogButton id="demo" className="demo-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <circle cx="10" cy="10" r="7.5" />
              <path d="M15.5 15.5 22 22M6 10a4 4 0 0 1 4-4" strokeLinecap="round" />
            </svg>
            <span>Try a sample scan</span>
          </DialogButton>
        </div>
        <Portrait />
      </main>

      <footer className="site-footer wrap">
        <span>
          <svg width="16" height="18" viewBox="0 0 16 18" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <rect x="2" y="7" width="12" height="9" rx="2" />
            <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M8 10v3" />
          </svg>
          Scans stay in your browser
        </span>
        <a href="https://russel.is-a.dev/">Made by Russel Daniel Paul</a>
      </footer>
      <ShowcaseDialogs />
    </div>
  );
}
