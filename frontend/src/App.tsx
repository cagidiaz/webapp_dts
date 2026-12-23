import { OutlookClassicPage } from './pages/outlook-addin/OutlookClassicPage';
import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MainLayout } from './components/shared';
import { DashboardPage } from './pages/dashboard';
import { CorporateDashboardPage } from './pages/dashboard/CorporateDashboardPage';
import { LoginPage } from './pages/login';
import { UsersPage } from './pages/users';
import { 
  BalancesPage, 
  KeyPointsPage, 
  RatiosTablePage, 
  RatiosChartsPage,
  SimulationsPage
} from './pages/finance';
import { CustomersPage, ProductsPage, SalesBudgetPage, SalesOrdersPage, ProductBudgetPage, ValueEntriesPage, SalesInvoicesPage, QuotesPage } from './pages/sales';
import { ProductMarginPage } from './pages/sales/ProductMarginPage';
import { CrmPage } from './pages/crm';
import { CrmPermissionGuard } from './components/CrmPermissionGuard';
import { VendorsPage, PurchaseOrdersPage } from './pages/purchases';
import { SettingsPage } from './pages/settings';
import { BudgetGeneratorPage } from './pages/settings/BudgetGeneratorPage';
import { ManualsPage } from './pages/help/ManualsPage';
import { OutlookAddinPage } from './pages/outlook-addin/OutlookAddinPage';

import { supabase } from './api/supabase';
import { useAuthStore } from './store/authStore';
import { useMaintenance } from './api/maintenance';

// Initialize React Query client
const queryClient = new QueryClient();

/**
 * Ensures that when navigating to a new route, 
 * the window scrolls back to the top automatically.
 */
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const CrmIndexRedirect = () => {
  const location = useLocation();
  return <Navigate to={`customers${location.search}`} replace />;
};

const ProtectedRoute = () => {
  const { session, profile, loadingProfile, signOut } = useAuthStore();
  const role = profile?.roles?.name?.toUpperCase();
  const exempt = role === 'ADMIN' || role === 'DIRECCION';
  const maintenance = useMaintenance(!!session && !loadingProfile && !exempt);
  if (!session) {
    return <Navigate to="/login" replace />;
  }
  if (loadingProfile || (!exempt && maintenance.isPending)) {
    return <p className="px-6 py-16" role="status">Comprobando el acceso…</p>;
  }
  if (!exempt && maintenance.data) {
    return (
      <div className="fixed inset-0 bg-[#051128]">
        <iframe title="PULSE en mantenimiento" className="h-full w-full border-0" src="/mantenimiento/index.html" />
        <button className="absolute right-[calc(7%+60px)] top-[clamp(22px,5vh,60px)] h-11 text-sm text-white hover:underline max-[800px]:top-[22px]" onClick={() => void signOut()}>
          Cerrar sesión
        </button>
      </div>
    );
  }
  return <Outlet />;
};

const RoleGuard = ({ allowedRoles, children }: { allowedRoles: string[], children: React.ReactNode }) => {
  const { profile } = useAuthStore();
  const userRole = profile?.roles?.name?.toUpperCase() || '';
  
  if (!profile) return null; // Wait for profile to load
  
  if (!allowedRoles.includes(userRole)) {
    return <Navigate to="/dashboard" replace />;
  }
  
  return <>{children}</>;
};

const App: React.FC<{ onStartupReady?: () => void }> = ({ onStartupReady }) => {
  const { setSession } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [sessionLoadFailed, setSessionLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(
      ({ data: { session } }) => {
        if (!active) return;
        void setSession(session);
        setLoading(false);
      },
      (error: unknown) => {
        if (!active) return;
        console.error('Error al comprobar la sesión', error);
        setSessionLoadFailed(true);
        setLoading(false);
      },
    );

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event: any, session: any) => {
      setSession(session);
      if (session) {
        localStorage.setItem('access_token', session.access_token);
      } else {
        localStorage.removeItem('access_token');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [setSession]);

  useEffect(() => {
    if (!loading) onStartupReady?.();
  }, [loading, onStartupReady]);

  // En las rutas de Outlook Add-in (/outlook-crm y /outlook-addin) no bloqueamos con pantalla en blanco por Supabase
  const isOutlookRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/outlook-');

  if (loading && !isOutlookRoute) return <p className="px-6 py-16" role="status">Comprobando la sesión…</p>;
  if (sessionLoadFailed && !isOutlookRoute) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16" role="alert">
        <h1 className="text-xl font-semibold">No se pudo comprobar la sesión</h1>
        <button className="mt-4 rounded border px-4 py-2" onClick={() => window.location.reload()}>Reintentar</button>
      </main>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop /> {/* Reset scroll position on route change */}
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/outlook-addin" element={<OutlookAddinPage />} />
          <Route path="/outlook-crm" element={<OutlookAddinPage />} />
          <Route path="/outlook-classic" element={<OutlookClassicPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="corporate" element={
                <RoleGuard allowedRoles={['ADMIN', 'DIRECCION']}><CorporateDashboardPage /></RoleGuard>
              } />
              <Route path="help/manuals" element={<ManualsPage />} />

              {/* Modulo Finanzas: ADMIN y DIRECCION */}
              <Route path="finance" element={<RoleGuard allowedRoles={['ADMIN', 'DIRECCION']}><Outlet /></RoleGuard>}>
                <Route index element={<Navigate to="balances" replace />} />
                <Route path="balances" element={<BalancesPage />} />
                <Route path="key-points" element={<KeyPointsPage />} />
                <Route path="ratios-table" element={<RatiosTablePage />} />
                <Route path="ratios-charts" element={<RatiosChartsPage />} />
                <Route path="simulations" element={<SimulationsPage />} />
              </Route>

              {/* Modulo Ventas: Todos los roles (ADMIN, DIRECCION, VENTAS, OPERACIONES, PRODUCCION, TESTER) */}
              <Route path="sales" element={<RoleGuard allowedRoles={['ADMIN', 'DIRECCION', 'VENTAS', 'OPERACIONES', 'PRODUCCION', 'TESTER']}><Outlet /></RoleGuard>}>
                <Route index element={<Navigate to="customers" replace />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="products" element={<ProductsPage />} />
                <Route path="orders" element={<SalesOrdersPage />} />
                <Route path="budgets" element={<SalesBudgetPage />} />
                <Route path="product-budgets" element={<ProductBudgetPage />} />
                <Route path="invoices" element={<SalesInvoicesPage />} />
                <Route path="product-margin" element={<ProductMarginPage />} />
                <Route path="quotes" element={<QuotesPage />} />
                <Route path="value-entries" element={<RoleGuard allowedRoles={['ADMIN', 'DIRECCION']}><ValueEntriesPage /></RoleGuard>} />
              </Route>
              
              {/* Modulo Compras: ADMIN, DIRECCION, OPERACIONES, PRODUCCION, TESTER */}
              <Route path="purchases" element={<RoleGuard allowedRoles={['ADMIN', 'DIRECCION', 'OPERACIONES', 'PRODUCCION', 'TESTER']}><Outlet /></RoleGuard>}>
                <Route index element={<Navigate to="vendors" replace />} />
                <Route path="vendors" element={<VendorsPage />} />
                <Route path="orders" element={<PurchaseOrdersPage />} />
              </Route>

              <Route path="crm" element={<CrmPermissionGuard />}>
                <Route index element={<CrmIndexRedirect />} />
                <Route path="customers" element={<CrmPage mode="customers" />} />
                <Route path="contacts" element={<CrmPage mode="contacts" />} />
                <Route path="pipeline" element={<CrmPage mode="pipeline" />} />
              </Route>
              <Route path="users" element={<RoleGuard allowedRoles={['ADMIN']}><UsersPage /></RoleGuard>} />
              <Route path="settings" element={<RoleGuard allowedRoles={['ADMIN', 'DIRECCION', 'VENTAS', 'OPERACIONES', 'PRODUCCION', 'TESTER']}><SettingsPage /></RoleGuard>} />
              <Route path="settings/budget-generator" element={<RoleGuard allowedRoles={['ADMIN', 'DIRECCION', 'VENTAS', 'OPERACIONES', 'PRODUCCION', 'TESTER']}><BudgetGeneratorPage /></RoleGuard>} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
