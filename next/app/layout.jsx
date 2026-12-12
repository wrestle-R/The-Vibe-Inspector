import { sitePath } from '../site-path.js';
import './site.css';

const description = 'I sent a knight to count design clichés. He came back with a score and some opinions.';

export const metadata = {
  title: 'Trial of Seven Vibes · A browser extension for Firefox and Chrome',
  description,
  icons: { icon: sitePath('popup/assets/icon-48.png') },
  openGraph: { title: 'Trial of Seven Vibes', description, type: 'website' },
  other: {
    'page-type': 'software',
    'site-kind': 'software',
    'trial-of-seven-vibes': 'landing',
  },
};

export const viewport = { themeColor: '#081524' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-type="software">
      <body>{children}</body>
    </html>
  );
}
