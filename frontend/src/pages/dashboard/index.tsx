import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { CorporateDashboardPage } from './CorporateDashboardPage';
import { useViewPermissions } from '../../hooks/useViewPermissions';
import { SalesDashboard } from './components/SalesDashboard';
import './dashboard-entry.css';

export const DashboardPage = ({ corporate = false }: { corporate?: boolean }) => {
  const { profile } = useAuthStore();
  const permissions = useViewPermissions();
  const { hash, key, search } = useLocation();
  const userRole = profile?.roles?.name?.toUpperCase() || '';

  React.useEffect(() => {
    if (hash !== '#agenda-crm') return;
    const scroll = () => { const agenda = document.getElementById('agenda-crm'); if (!agenda) return false; agenda.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true; };
    if (scroll()) return;
    const observer = new MutationObserver(() => { if (scroll()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => observer.disconnect(), 10000);
    return () => { observer.disconnect(); window.clearTimeout(timeout); };
  }, [hash, key]);

  if (!profile) return null;
  const executive = ['ADMIN', 'DIRECCION'].includes(userRole);
  if (executive && !corporate) {
    return <Navigate to={{ pathname: '/corporate', search, hash }} replace />;
  }

  if (permissions.isPending) return <p role="status" className="p-6">Comprobando permisos…</p>;
  if (permissions.isError) return (
    <p role="alert" className="p-6">No se pudieron comprobar los permisos.{' '}
      <button className="underline" onClick={() => void permissions.refetch()}>Reintentar</button>
    </p>
  );

  if (executive && permissions.data.some(p => p.routePath === '/corporate' && p.canView === true)) {
    return <CorporateDashboardPage />;
  }
  if (['VENTAS', 'OPERACIONES', 'PRODUCCION', 'TESTER'].includes(userRole)
    && !permissions.data.some(p => p.routePath === '/dashboard' && !p.canView)) {
    return <SalesDashboard />;
  }
  return <p role="alert" className="p-6">Tu perfil no tiene acceso al panel de inicio. Selecciona otra vista del menú.</p>;
};
