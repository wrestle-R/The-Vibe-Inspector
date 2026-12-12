import Image from 'next/image';
import { sitePath } from '../site-path.js';

export function Download({ browser }) {
  const chrome = browser === 'Chrome';
  const file = chrome ? 'trial-of-seven-vibes-chrome.zip' : 'trial-of-seven-vibes.zip';
  return (
    <a className="download" href={sitePath(file)} aria-label={`Download for ${browser}`} download>
      <Image width={25} height={25} src={sitePath('assets/' + browser.toLowerCase() + '.svg')} alt="" />
      <span><span className="download-prefix">Download for </span>{browser}<span className="compact-label"> ZIP</span></span>
      <svg width="17" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 2v9m-4-4 4 4 4-4M2.5 12v3.5h13V12" />
      </svg>
    </a>
  );
}
