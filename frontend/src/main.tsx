import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { PulseStartup } from './components/PulseStartup';
import { useUIStore } from './store/uiStore';
import './index.css';

const rootElement = document.getElementById('root')!;
const showPulse = !window.location.pathname.startsWith('/outlook-');
if (showPulse) {
  document.documentElement.classList.toggle('dark', useUIStore.getState().theme === 'dark');
}

function renderApp() {
  const root = createRoot(rootElement);
  const render = (content: ReactNode, ready = false) => root.render(
    <StrictMode>
      {showPulse ? <PulseStartup ready={ready}>{content}</PulseStartup> : content}
    </StrictMode>,
  );
  const renderError = (message: string) => render(
    <main className="mx-auto max-w-lg px-6 py-16" role="alert">
      <h1 className="text-xl font-semibold">No se pudo iniciar PULSE</h1>
      <p className="my-4">{message}</p>
      <button className="rounded border px-4 py-2" onClick={() => window.location.reload()}>Reintentar</button>
    </main>,
    true,
  );

  render(<p className="px-6 py-16" role="status">Cargando PULSE…</p>);
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
    renderError('Falta la configuración de Supabase. Revisa las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY del frontend y vuelve a arrancar el servidor.');
    return;
  }
  void import('./App').then(
    ({ default: App }) => {
      function onStartupReady() {
        render(<App onStartupReady={onStartupReady} />, true);
      }
      render(<App onStartupReady={showPulse ? onStartupReady : undefined} />);
    },
    (error: unknown) => {
      console.error('Error al cargar la aplicación', error);
      renderError('Ha fallado la carga de la aplicación. Recarga la página para volver a intentarlo.');
    },
  );
}

if (window.__dtsOfficeReady) {
  rootElement.textContent = 'Conectando con Outlook…';
  void window.__dtsOfficeReady.then(renderApp, () => {
    rootElement.textContent = 'No se pudo iniciar la conexión con Outlook. Comprueba que el navegador permite cargar Office.js de Microsoft y vuelve a intentarlo.';
    const retry = document.createElement('button');
    retry.textContent = 'Reintentar';
    retry.onclick = () => window.location.reload();
    rootElement.appendChild(retry);
  });
} else {
  renderApp();
}
