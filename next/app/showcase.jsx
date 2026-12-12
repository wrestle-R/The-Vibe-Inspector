'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { placeDuncan } from '../public/popup/companion.js';
import { duncanModel } from '../public/popup/rig.js';
import { sitePath } from '../site-path.js';

const partyLabel = 'Duncan and Nitpick read over Egg’s shoulder as he inspects the report.';
const actions = [
  { motion: 'party', name: 'Together', label: partyLabel },
  { motion: 'stroll', name: 'Walk', pose: 'walker', label: 'Sir Duncan the Critic in his walking stance.' },
  { motion: 'jump', name: 'Jump', pose: 'jumper', label: 'Sir Duncan the Critic in his standing armor.' },
  { motion: 'gallop', name: 'Gallop', pose: 'mounted', label: 'Sir Duncan the Critic riding Nitpick.' },
  { motion: 'joust', name: 'Joust', pose: 'mounted', label: 'Sir Duncan the Critic with his lance on Nitpick.' },
];

function AnimatedRig({ action }) {
  const stage = useRef(null);

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    function render() {
      const motion = reduce.matches ? 'idle' : action.motion;
      placeDuncan(duncanModel(action.pose, motion), stage.current);
    }

    render();
    reduce.addEventListener('change', render);
    return () => reduce.removeEventListener('change', render);
  }, [action]);

  return <div ref={stage} className="hero-rig" role="img" aria-label={action.label} />;
}

export function CharacterStage() {
  const [{ action, replay }, setSelection] = useState({ action: actions[0], replay: 0 });

  return (
    <div className="hero-art">
      {action.motion === 'party' ? (
        <div className="hero-rig" role="img" aria-label={action.label}>
          <Image className="travellers" src={sitePath('assets/travellers.webp')} width={1254} height={1254} alt="" loading="eager" />
        </div>
      ) : <AnimatedRig key={replay} action={action} />}
      <div className="hero-motion" role="group" aria-label="Character animations">
        {actions.map(option => (
          <button
            key={option.motion}
            type="button"
            className="text-button"
            aria-pressed={option === action}
            onClick={() => setSelection(current => ({ action: option, replay: current.replay + 1 }))}
          >
            {option.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DialogButton({ id, children, className = 'text-button' }) {
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      onClick={() => document.getElementById(id).showModal()}
    >
      {children}
    </button>
  );
}

function DialogHeading({ id, title, closeLabel }) {
  return (
    <div className="dialog-heading">
      <h2 id={id}>{title}</h2>
      <form method="dialog">
        <button autoFocus className="close-button" type="submit" aria-label={closeLabel}>×</button>
      </form>
    </div>
  );
}

function SampleDialog() {
  const iframe = useRef(null);
  const observer = useRef(null);
  const cleanup = useRef(null);

  useEffect(() => () => {
    observer.current?.disconnect();
    cleanup.current?.();
  }, []);

  function fitOnLoad() {
    observer.current?.disconnect();
    cleanup.current?.();
    const frame = iframe.current;
    const popup = frame.contentDocument;
    if (!popup?.body) return;

    const fit = () => { frame.style.height = Math.ceil(popup.body.getBoundingClientRect().height) + 'px'; };
    observer.current = new ResizeObserver(fit);
    observer.current.observe(popup.body);
    fit();

    function closeOnEscape(event) {
      if (event.key === 'Escape' && !event.defaultPrevented) frame.closest('dialog').close();
    }

    popup.addEventListener('keydown', closeOnEscape);
    cleanup.current = () => popup.removeEventListener('keydown', closeOnEscape);
  }

  return (
    <dialog id="demo" aria-labelledby="demo-title">
      <DialogHeading id="demo-title" title="Sample scan" closeLabel="Close sample scan" />
      <iframe
        ref={iframe}
        title="Trial of Seven Vibes sample popup"
        src={sitePath('popup/popup.html')}
        loading="lazy"
        allow="clipboard-write"
        onLoad={fitOnLoad}
      />
    </dialog>
  );
}

export function ShowcaseDialogs() {
  return (
    <>
      <dialog id="install" aria-labelledby="install-title">
        <DialogHeading id="install-title" title="Install in Firefox" closeLabel="Close install guide" />
        <p>I made this for Firefox. You can try the ZIP until you restart the browser.</p>
        <ol>
          <li>Download the add-on ZIP.</li>
          <li>Open <code>about:debugging</code> in Firefox and choose <strong>This Firefox</strong>.</li>
          <li>Choose <strong>Load Temporary Add-on</strong> and select the ZIP.</li>
        </ol>
        <a className="primary button" href={sitePath('trial-of-seven-vibes.zip')} download>
          Download the ZIP <span aria-hidden="true">↓</span>
        </a>
      </dialog>
      <SampleDialog />
    </>
  );
}
