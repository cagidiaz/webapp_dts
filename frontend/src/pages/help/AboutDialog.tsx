import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { Activity, BookOpen, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useUpdatesStore } from '../../store/updatesStore';
import './AboutDialog.css';

declare const __PULSE_BUILD__: { date: string; revision: string | null };

const version = import.meta.env.VITE_APP_VERSION?.trim();
const buildDate = new Intl.DateTimeFormat('es-ES', {
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(new Date(__PULSE_BUILD__.date));

interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
  canViewManuals: boolean;
  onOpenManuals: () => void;
}

export function AboutDialog({ open, onClose, canViewManuals, onOpenManuals }: AboutDialogProps) {
  const openUpdates = useUpdatesStore((state) => state.openModal);

  return (
    <Dialog open={open} onClose={onClose} className="relative z-60">
      <DialogBackdrop className="fixed inset-0 bg-slate-950/55" />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-xl dark:border-white/10 dark:bg-surface-card-dark dark:text-slate-100">
            <svg
              className="about-ecg mb-4 block h-10 w-full"
              viewBox="0 0 400 42"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="about-ecg-ink">
                  <stop offset="0%" stopColor="var(--about-ecg-start)" />
                  <stop offset="100%" stopColor="var(--about-ecg-end)" />
                </linearGradient>
              </defs>
              <path
                className="about-ecg__trace"
                d="M2 23H99L110 18L120 27L131 11L143 32L153 21L160 23H197L211 15L222 27L238 3L255 39L270 14L282 27L292 23H398"
                pathLength="1"
                fill="none"
                stroke="url(#about-ecg-ink)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <header className="flex items-start gap-3">
              <span className="rounded-xl bg-dts-secondary/15 p-2.5 text-dts-primary dark:text-dts-secondary">
                <Activity size={25} aria-hidden="true" />
              </span>
              <div className="flex-1">
                <DialogTitle className="text-xl font-bold text-dts-primary dark:text-white">
                  Acerca de PULSE
                </DialogTitle>
                <p className="text-xs font-semibold tracking-widest text-slate-600 dark:text-slate-300">
                  DTS INSTRUMENTS
                </p>
              </div>
              <button
                type="button"
                autoFocus
                onClick={onClose}
                aria-label="Cerrar Acerca de PULSE"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-dts-primary focus-visible:outline-2 focus-visible:outline-dts-secondary dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <p className="mt-5 text-sm leading-relaxed">
              Aplicación interna de dTS Instruments para consultar indicadores de negocio y gestionar la actividad comercial.
              Reúne ventas, finanzas, compras y CRM según los permisos de cada usuario.
            </p>

            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 rounded-xl bg-slate-50 p-4 text-sm dark:bg-white/5">
              {version && <><dt className="font-medium">Versión</dt><dd>{version}</dd></>}
              <dt className="font-medium">Compilación</dt>
              <dd>{buildDate}{import.meta.env.DEV && ' · Desarrollo'}</dd>
              {__PULSE_BUILD__.revision && (
                <><dt className="font-medium">Revisión</dt><dd><code>{__PULSE_BUILD__.revision}</code></dd></>
              )}
            </dl>

            <h2 className="mt-5 text-sm font-semibold">Soporte</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Si necesitas ayuda, contacta con la administración de PULSE e indica la compilación o revisión que ves arriba.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {canViewManuals && (
                <Link
                  to="/help/manuals"
                  onClick={() => { onClose(); onOpenManuals(); }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-dts-secondary dark:border-white/15 dark:hover:bg-white/10"
                >
                  <BookOpen size={15} aria-hidden="true" /> Manuales de usuario
                </Link>
              )}
              <button
                type="button"
                onClick={() => { onClose(); openUpdates('updates'); }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-dts-secondary dark:border-white/15 dark:hover:bg-white/10"
              >
                <Sparkles size={15} aria-hidden="true" /> Novedades
              </button>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
