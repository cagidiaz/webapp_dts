import { Wrench } from 'lucide-react';
import { useChangeMaintenance, useMaintenance } from '../../../api/maintenance';

export function MaintenanceSettings() {
  const status = useMaintenance(true);
  const change = useChangeMaintenance();
  const active = status.data === true;
  const toggle = () => {
    if (!active && !window.confirm('¿Activar el mantenimiento? Los usuarios salvo ADMIN y DIRECCIÓN dejarán de ver la aplicación y podrían perder cambios sin guardar.')) return;
    change.mutate(!active);
  };

  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-surface-card-dark">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-white">
          <span className="rounded-xl bg-cyan-500/10 p-2 text-dts-secondary"><Wrench size={20} /></span>
          Modo mantenimiento
        </h2>
        <button type="button" role="switch" aria-label="Modo mantenimiento" aria-checked={active}
          disabled={status.data === undefined || status.isError || change.isPending} onClick={toggle}
          className={`w-12 shrink-0 rounded-full p-1 transition-colors disabled:opacity-50 ${active ? 'bg-amber-500' : 'bg-gray-400'}`}>
          <span className={`block size-5 rounded-full bg-white shadow transition-transform ${active ? 'translate-x-5' : ''}`} />
        </button>
      </div>
      <p className="mt-3 text-sm text-gray-600 dark:text-gray-300" role="status">
        <strong>{change.isPending ? 'Guardando…' : status.isError ? 'Estado desconocido.' : status.isPending ? 'Comprobando…' : active ? 'Activado.' : 'Desactivado.'}</strong>{' '}
        ADMIN y DIRECCIÓN mantienen el acceso. El resto verá la página de mantenimiento mientras esté activo.
      </p>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        <a className="text-dts-secondary underline" href="/mantenimiento/index.html" target="_blank" rel="noopener noreferrer">Vista previa</a>
        {status.isError && <button type="button" onClick={() => void status.refetch()}>Reintentar consulta</button>}
      </div>
      {(change.isError || status.isError) && <p role="alert" className="mt-2 text-sm text-red-500">
        {status.isError ? 'No se pudo consultar el mantenimiento.' : 'No se pudo confirmar el cambio. Comprueba el estado antes de reintentar.'}
      </p>}
    </section>
  );
}
