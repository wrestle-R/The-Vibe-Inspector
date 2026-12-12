import Image from 'next/image';
import { sitePath } from '../site-path.js';
import { CharacterStage, DialogButton, ShowcaseDialogs } from './showcase.jsx';

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header wrap">
        <a className="wordmark" href={sitePath()} aria-label="Trial of Seven Vibes home">
          <Image src={sitePath('popup/assets/icon-48.png')} width={36} height={36} alt="" />
          <span>Trial of Seven Vibes</span>
        </a>
        <DialogButton id="install" className="text-button guide">
          Install guide <span aria-hidden="true">↗</span>
        </DialogButton>
      </header>
      <main id="main" className="hero wrap">
        <div className="hero-copy">
          <h1>I sent a knight.<br /><em>He has notes.</em></h1>
          <p>Sir Duncan the Critic looks for design clichés on the page you&apos;re on. Egg keeps count. Nitpick is the horse.</p>
          <div className="hero-actions">
            <a className="primary button" href={sitePath('trial-of-seven-vibes.zip')} download>
              Download for Firefox <span aria-hidden="true">↓</span>
            </a>
            <DialogButton id="demo">
              Try a sample scan <span aria-hidden="true">↗</span>
            </DialogButton>
          </div>
        </div>
        <CharacterStage />
      </main>
      <footer className="site-footer wrap">
        <span>For Firefox desktop</span>
        <span>The scan stays in your browser.</span>
      </footer>
      <ShowcaseDialogs />
    </>
  );
}
