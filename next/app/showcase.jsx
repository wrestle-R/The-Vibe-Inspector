'use client';

import { useEffect, useRef } from 'react';
import { sitePath } from '../site-path.js';
import { Download } from './download.jsx';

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

    popup.defaultView.addEventListener('keydown', closeOnEscape);
    cleanup.current = () => popup.defaultView?.removeEventListener('keydown', closeOnEscape);
  }

  return (
    <dialog id="demo" aria-labelledby="demo-title">
      <DialogHeading id="demo-title" title="Sample scan" closeLabel="Close sample scan" />
      <div className="sample-body">
        <div className="sample-stage" />
        <iframe
          ref={iframe}
          title="Trial of Seven Vibes sample popup"
          src={sitePath('popup/')}
          loading="lazy"
          allow="clipboard-write"
          onLoad={fitOnLoad}
        />
      </div>
    </dialog>
  );
}

export function ShowcaseDialogs() {
  return (
    <>
      <dialog id="install" aria-labelledby="install-title">
        <DialogHeading id="install-title" title="Install on desktop" closeLabel="Close install guide" />
        <p>Allow site access so Duncan can appear on websites. Reload any tabs you already had open. He only scans when you choose <strong>Inspect this page</strong>.</p>
        <section>
          <h3>Firefox</h3>
          <p>Open <code>about:debugging</code>, select <strong>This Firefox</strong>, then <strong>Load Temporary Add-on</strong>. Choose the ZIP file. It stays installed until Firefox restarts.</p>
          <Download browser="Firefox" />
        </section>
        <section>
          <h3>Chrome</h3>
          <p>Extract the ZIP. Open <code>chrome://extensions</code> and turn on <strong>Developer mode</strong>. Choose <strong>Load unpacked</strong> and select the folder containing <code>manifest.json</code>. Keep that folder in place.</p>
          <Download browser="Chrome" />
        </section>
      </dialog>
      <SampleDialog />
    </>
  );
}
