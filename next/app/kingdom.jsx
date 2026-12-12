'use client';

import { flushSync } from 'react-dom';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { sitePath } from '../site-path.js';
import { DialogButton } from './showcase.jsx';
import { animateSky } from './sky.js';

function SkyIcon({ day }) {
  return (
    <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none">
      {day ? <path d="M20.9 13A9 9 0 1 1 11 3a7 7 0 0 0 9.9 10Z" /> : <>
        <circle cx="12" cy="12" r="4.4" />
        {Array.from({ length: 8 }, (_, i) => <path key={i} d="M12 1.4V4" transform={`rotate(${i * 45} 12 12)`} />)}
      </>}
    </svg>
  );
}

export function Kingdom({ children }) {
  const [day, setDay] = useState(true);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const sky = useRef(null);
  const night = useRef(null);
  const controller = useRef(null);
  const mode = day ? 'Switch to night' : 'Switch to day';

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(motion.matches);
    sync();
    motion.addEventListener('change', sync);
    controller.current = animateSky(sky.current);
    return () => {
      motion.removeEventListener('change', sync);
      controller.current.destroy();
    };
  }, []);

  useEffect(() => {
    controller.current.pause(paused || reduced);
  }, [paused, reduced]);

  async function eclipse() {
    try {
      await night.current.decode();
    } catch {
      // An interrupted image request should leave the current landscape intact.
      return;
    }
    const swap = () => setDay(value => !value);
    if (!document.startViewTransition || reduced || paused) return swap();
    document.startViewTransition(() => flushSync(swap));
  }

  return (
    <>
      <header className="nav" data-day={day}>
        <a className="skip-link" href="#main">Skip to content</a>
        <div className="brand">
          <Image src={sitePath('popup/assets/icon-128.png?crest')} alt="" width={43} height={43} />
          <span>A browser extension</span>
        </div>
        <nav aria-label="Main">
          <DialogButton id="install">Install guide</DialogButton>
          <a aria-label="GitHub" href="https://github.com/wrestle-R/The-Vibe-Inspector">
            <Image src={sitePath('assets/github.svg')} width={19} height={19} alt="" /><span>GitHub</span>
          </a>
          <button type="button" className="mode" aria-label={mode} title={mode} onClick={eclipse}>
            <SkyIcon day={day} />
          </button>
          <button type="button" className="pause" aria-label={paused ? 'Play animation' : 'Pause animation'}
            title={paused ? 'Play animation' : 'Pause animation'} onClick={() => setPaused(value => !value)}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d={paused ? 'M5 3 16 10 5 17Z' : 'M5 4h3.4v12H5zM11.6 4H15v12h-3.4z'} />
            </svg>
          </button>
        </nav>
      </header>
      <main id="main" className="kingdom" data-day={day} data-paused={paused}>
        <section className="hero" data-enter="" aria-labelledby="title">
          <div className="scene" aria-hidden="true">
            <Image className="landscape day" src={sitePath('assets/day.webp')} alt="" width={1536} height={1024} preload />
            <Image className="landscape night" ref={night} src={sitePath('assets/night.webp')} alt="" width={1536} height={1024} loading="eager" fetchPriority="low" />
            <div className="corona" />
            <canvas ref={sky} />
          </div>
          <div className="wrap">
            {children}
            <footer>
              <a href="https://russel.is-a.dev/">By <span>Russel Daniel Paul</span></a>
              <span className="privacy">
                <svg width="15" height="17" viewBox="0 0 16 18" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true">
                  <rect x="2" y="7.5" width="12" height="9" rx="2" /><path d="M4.5 7.5V5a3.5 3.5 0 1 1 7 0v2.5M8 11v2.5" />
                </svg>
                Scans stay in your browser
              </span>
            </footer>
          </div>
        </section>
      </main>
    </>
  );
}
