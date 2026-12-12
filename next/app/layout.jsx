import { sitePath } from '../site-path.js';
import './site.css';

const description = 'Sir Duncan the Critic checks the page for seven design clichés and delivers a score out of 100. Try a sample verdict or download the extension for Chrome and Firefox.';

export const metadata = {
  title: 'Trial of Seven Vibes · A browser extension for Firefox and Chrome',
  description,
  icons: { icon: sitePath('popup/assets/icon-128.png?crest') },
  openGraph: {
    title: 'Trial of Seven Vibes',
    description,
    type: 'website',
    images: [{
      url: 'https://trial-of-seven-vibes.vercel.app/assets/day.webp',
      width: 1536,
      height: 1024,
      alt: 'Dunk and Egg walk on either side of Nitpick in the hills.',
    }],
  },
  other: {
    'page-type': 'software',
    'site-kind': 'software',
    'trial-of-seven-vibes': 'landing',
  },
};

export const viewport = { themeColor: '#f7efd9' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-type="software">
      <body>{children}</body>
    </html>
  );
}
