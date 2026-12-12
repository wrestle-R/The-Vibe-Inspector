import Image from 'next/image';
import { sitePath } from '../site-path.js';
import { DialogButton, ShowcaseDialogs } from './showcase.jsx';
import { Download } from './download.jsx';

function Inkwell() {
  return (
    <svg className="inkwell" viewBox="0 0 64 56" fill="currentColor" aria-hidden="true">
      <path d="M18 35q-2-3 1-4h15q3 1 1 4l-1 2 7 5 1 9q-14 3-31 0l1-9 7-5zm2 1 1 2-6 5q7-1 12 0l10-1-5-4 1-2q-6 1-13 0Zm-5 9-1 5h3v-5zm5-12v1h13v-1z"/>
      <path d="M26 31C30 17 38 7 59 2c-4 3-3 6-6 10l-6 2 5-1q-3 6-10 7h5q-3 5-15 6l-4 7zm2-1Q37 15 53 6 36 14 28 30Z" fillRule="evenodd"/>
      <path d="M3 53q22-2 54 0-29 2-54 0m41-5 7-1-6 2z"/>
    </svg>
  );
}

function Court() {
  return (
    <DialogButton id="demo" className="court">
      <Image src={sitePath('assets/court.webp')} width={1536} height={1024}
        alt="Open the sample scan with Duncan, Egg and Nitpick" preload />
      <svg className="monogram" viewBox="0 0 1536 1024" aria-hidden="true">
        <g transform="translate(779 751) skewX(-9) rotate(-2)" fill="currentColor">
          <text textAnchor="middle" y="29">VII</text>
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
    <>
      <main>
        <section className="hero" aria-labelledby="title" data-enter="">
          <div className="wrap">
            <header>
              <a className="skip-link" href="#main">Skip to content</a>
              <nav aria-label="Main">
                <DialogButton id="install">Install guide</DialogButton>
                <Inkwell />
                <span className="rule" aria-hidden="true" />
                <a href="https://github.com/wrestle-R/The-Vibe-Inspector">GitHub</a>
              </nav>
            </header>

            <div className="hero-text" id="main">
              <h1 id="title">Trial <em>of</em> <span>Seven Vibes</span></h1>
              <p>A browser extension that checks for seven design clichés. <em>The horse has notes.</em></p>
              <Court />
              <div className="downloads">
                <Download browser="Firefox" />
                <Download browser="Chrome" />
              </div>
              <DialogButton id="demo" className="sample">Try a sample scan</DialogButton>
            </div>

            <footer>
              <a href="https://russel.is-a.dev/">By Russel Daniel Paul</a>
              <span>Scans stay in your browser</span>
            </footer>
          </div>
        </section>
      </main>
      <ShowcaseDialogs />
    </>
  );
}
