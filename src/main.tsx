import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const App = lazy(() => import('./App'));
const AdminApp = lazy(() => import('./admin/AdminApp'));

const isAdminRoute =
  typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#150b0f] text-xs text-on-surface-variant">
          Đang tải không gian...
        </div>
      }
    >
      {isAdminRoute ? <AdminApp /> : <App />}
    </Suspense>
  </StrictMode>,
);

if (!isAdminRoute && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {
        // Service worker registration is best-effort
      });
  });
}
