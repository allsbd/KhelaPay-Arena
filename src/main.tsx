import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (import.meta.env.DEV && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker
    .getRegistrations()
    .then(async (regs) => {
      await Promise.all(regs.map((reg) => reg.unregister()));
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      if (hadController && !sessionStorage.getItem('kp_dev_sw_cleared')) {
        sessionStorage.setItem('kp_dev_sw_cleared', '1');
        window.location.reload();
      }
    })
    .catch(() => {});
} else if (import.meta.env.PROD) {
  registerSW({
    immediate: true
  });
}

createRoot(document.getElementById('root')!).render(<App />);
