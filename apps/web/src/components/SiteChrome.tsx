import { Wordmark } from './Wordmark';

export function SiteNav() {
  return (
    <header className="site-nav">
      <a className="brand" href="#/" aria-label="Tideline home">
        <Wordmark />
      </a>
      <nav aria-label="Main">
        <a href="#/docs/getting-started">Docs</a>
        <a href="#/privacy">Privacy</a>
        <a href="https://github.com/tejas0111/tideline" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
      </nav>
      <a className="btn small" href="#/read">
        Open the reader
      </a>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <Wordmark small />
        <p>A hands-free reading desk. Camera only, on-device, nothing stored.</p>
      </div>
      <nav aria-label="Footer">
        <a href="#/read">Reader</a>
        <a href="#/docs/getting-started">Docs</a>
        <a href="#/privacy">Privacy</a>
        <a href="https://github.com/tejas0111/tideline" target="_blank" rel="noopener noreferrer">
          Source
        </a>
      </nav>
      <p className="fine">
        Built for the Presage SmartSpectra SDK Challenge: Round Two. MIT licensed. Not a medical device.
      </p>
    </footer>
  );
}
