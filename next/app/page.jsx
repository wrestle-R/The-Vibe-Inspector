import Image from 'next/image';
import { sitePath } from '../site-path.js';
import { DialogButton, ShowcaseDialogs } from './showcase.jsx';
import { Download } from './download.jsx';

function Crest() {
  return (
    <svg className="crest" viewBox="0 0 88 72" fill="currentColor" aria-hidden="true">
      <path id="sprig" d="M42 65C21 63 7 48 11 23Q9 17 14 10q2 8-2 13l-.3 7q1-7 8-10-2 9-8 12l1 6q1-6 7-10 0 8-6 12l3 6q-1-6 5-11 1 7-4 13l5 5q-2-5 1-11 4 6 1 13l6 4q-3-4-2-10 5 4 5 11 5 3 11 4l-7 5zm-31-32Q4 31 3 21q6 3 8 12zm3 11Q6 43 3 34q8 3 11 10zm6 9Q10 54 6 46q9 1 14 7zm9 7q-9 4-17-3 9-1 17 3zm11 4q-8 7-18 2 8-4 18-2Z" />
      <use href="#sprig" transform="translate(88) scale(-1 1)" />
      <path d="M44 7C38 11 30 12 21 12c0 24 5 37 23 47 17-10 23-23 23-47-10 0-17-1-23-5Z" />
      <path d="M44 11q-9 5-19 5 0 28 19 39 19-11 19-39-10 0-19-5Z" stroke="var(--paper)" fill="none" />
      <text x="44" y="39" textAnchor="middle" fill="var(--paper)">VII</text>
      <path d="m44 42 2 3-2 4-2-4z" fill="var(--paper)" />
    </svg>
  );
}

function Court() {
  return (
    <DialogButton id="demo" className="court">
      <Image src={sitePath('assets/court.webp')} width={1536} height={1024}
        alt="Open the sample scan with Duncan, Egg and Nitpick" preload />
      <svg className="monogram" viewBox="0 0 1536 1024" aria-hidden="true">
        <g transform="translate(779 751) skewX(-9) rotate(-4)" fill="currentColor">
          <text textAnchor="middle" y="29">71%</text>
          <path className="proof-mark" pathLength="1" fill="none" stroke="currentColor" strokeWidth="6"
            strokeLinecap="round" d="M64-57C9-92-125-59-119 9S67 97 111 22C149-49 33-91-58-57" />
          <path d="M-81 52Q-20 40 85 45Q-8 47-76 58Zm36 9q30-8 86-7-39 2-86 7Z" />
        </g>
      </svg>
    </DialogButton>
  );
}

export default function Home() {
  return (
    <div className="cover">
      <header>
        <a className="skip-link" href="#main">Skip to content</a>
        <div className="imprint"><Crest />Browser extension</div>
        <nav aria-label="Main">
          <DialogButton id="install">Install guide</DialogButton>
          <a href="https://github.com/wrestle-R/The-Vibe-Inspector">
            <Image src={sitePath('assets/github.svg')} width={18} height={18} alt="" /> GitHub
          </a>
        </nav>
      </header>

      <main id="main" data-enter="">
        <h1>Trial <em>of</em> <span>Seven <em>Vibes</em></span></h1>
        <p>Sir Duncan pops up on the page to judge seven design clichés. <em>The horse has notes.</em></p>
        <Court />
        <div className="actions">
          <div className="downloads">
            <Download browser="Firefox" />
            <Download browser="Chrome" />
          </div>
          <DialogButton id="demo" className="sample">Try a sample scan</DialogButton>
        </div>
      </main>

      <footer>
        <a href="https://russel.is-a.dev/">By <span>Russel Daniel Paul</span></a>
        <span>Scans stay in your browser</span>
      </footer>
      <ShowcaseDialogs />
    </div>
  );
}
