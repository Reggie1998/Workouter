import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';
import { ensureSeeded } from './db/seed';
import { ensureDefaultPlan } from './db/plans';

registerSW({ immediate: true });

// Ask the browser not to evict our IndexedDB data under storage pressure.
navigator.storage?.persist?.().catch(() => {});

ensureSeeded()
  .then(ensureDefaultPlan)
  .catch((e) => console.error('Startup data setup failed', e))
  .finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );
});
