import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __hercircleDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

// Capture Chromium's install prompt as early as possible before React mounts
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    window.__hercircleDeferredPrompt = e as BeforeInstallPromptEvent;
    window.dispatchEvent(new Event('hercircle-pwa-prompt-ready'));
  });
  window.addEventListener('appinstalled', () => {
    window.__hercircleDeferredPrompt = null;
  });
}

// Register Service Worker in both dev preview and production builds
if (import.meta.env.DEV) {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('/dev-sw.js?dev-sw', { scope: '/', type: 'classic' })
      .catch(() => {
        // Ignore registration errors in restricted preview contexts
      });
  }
} else {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Ignore SW registration errors in restricted contexts
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
