import React from 'react';
import ReactDOM from 'react-dom/client';
import './theme/horizon.css';
import './theme/mobile.css';
import App from './App';

// Register offline-first Service Worker silently so browser natively supports standalone phone wrapper
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    const baseUrl = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
    const swUrl = `${baseUrl}sw.js`;
    navigator.serviceWorker.register(swUrl).catch(() => {
      // ignore on unsupported dev contexts
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
