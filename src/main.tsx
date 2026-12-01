import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-serif/400.css';
import '@fontsource/ibm-plex-serif/500.css';
import '@fontsource/ibm-plex-mono/400.css';
import './styles/medipim-tokens.css';
import './styles/app.css';
import './styles/brand.css';
import { App } from './App';
import { StoreProvider } from './data/store';
import { UiProvider } from './ui-context';

/**
 * After a deploy, a tab opened earlier asks for code chunks that no longer exist, such as the maps. Reloading picks up the new
 * version; at most once a minute, so a chunk that keeps failing ends in the error message instead of a reload loop.
 */
const RELOADED_AT = 'mc-chunk-reload';
window.addEventListener('vite:preloadError', (event) => {
  if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < 60_000) return;
  sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <UiProvider>
        <App />
      </UiProvider>
    </StoreProvider>
  </StrictMode>,
);
