import Image from 'next/image';
import { sitePath } from '../site-path.js';

export function Download({ browser }) {
  const chrome = browser === 'Chrome';
  const file = chrome ? 'trial-of-seven-vibes-chrome.zip' : 'trial-of-seven-vibes.zip';
  return (
    <a className="download" href={sitePath(file)} aria-label={`Download for ${browser}`} download>
      <Image width={25} height={25} src={sitePath('assets/' + browser.toLowerCase() + '.svg')} alt="" />
      <span><span className="download-prefix">Download for </span>{browser}<span className="compact-label"> ZIP</span></span>
    </a>
  );
}
