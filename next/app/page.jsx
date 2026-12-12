import { DialogButton, ShowcaseDialogs } from './showcase.jsx';
import { Download } from './download.jsx';
import { Kingdom } from './kingdom.jsx';

export default function Home() {
  return (
    <>
      <Kingdom>
        <div className="hero-text">
          <h1 id="title" aria-label="Trial of Seven Vibes">
            <span>Trial <em>of</em></span>{' '}<span>Seven Vibes</span>
          </h1>
          <p>Sir Duncan checks websites for seven design clichés.{' '}
            <em>His horse takes gradients personally.</em>
          </p>
          <div className="downloads">
            <Download browser="Firefox" />
            <Download browser="Chrome" />
          </div>
          <DialogButton id="demo" className="sample">Try a sample scan</DialogButton>
        </div>
        <DialogButton id="demo" className="travellers">
          <span className="sr-only">Open the sample scan with Duncan, Egg and Nitpick</span>
        </DialogButton>
      </Kingdom>
      <ShowcaseDialogs />
    </>
  );
}
