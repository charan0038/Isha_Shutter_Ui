import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';

const QuotationsPage = lazy(() =>
  import('./pages/QuotationsPage').then((m) => ({ default: m.QuotationsPage }))
);
const InvoicesPage = lazy(() =>
  import('./pages/InvoicesPage').then((m) => ({ default: m.InvoicesPage }))
);
const CustomersPage = lazy(() =>
  import('./pages/CustomersPage').then((m) => ({ default: m.CustomersPage }))
);
const ItemsPage = lazy(() =>
  import('./pages/ItemsPage').then((m) => ({ default: m.ItemsPage }))
);
const MastersPage = lazy(() =>
  import('./pages/MastersPage').then((m) => ({ default: m.MastersPage }))
);
const CompanyPage = lazy(() =>
  import('./pages/CompanyPage').then((m) => ({ default: m.CompanyPage }))
);
const SecurityPage = lazy(() =>
  import('./pages/SecurityPage').then((m) => ({ default: m.SecurityPage }))
);
const AuditLogsPage = lazy(() =>
  import('./pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage }))
);

const PageFallback: React.FC = () => (
  <div className="py-12 text-center text-slate-400 text-sm animate-pulse">Loading...</div>
);

const ProtectedRoute: React.FC<{ menuCode?: string; children: React.ReactNode }> = ({
  menuCode,
  children,
}) => {
  const { user, loading, hasPrivilege } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Loading...
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (menuCode && !hasPrivilege(menuCode, 'view')) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-bold text-slate-800">Access Denied</h2>
        <p className="text-sm text-slate-500 mt-1">You do not have permission to view this screen.</p>
      </div>
    );
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route
                index
                element={
                  <ProtectedRoute menuCode="DASHBOARD">
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="quotations"
                element={
                  <ProtectedRoute menuCode="QUOTATIONS">
                    <QuotationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="invoices"
                element={
                  <ProtectedRoute menuCode="INVOICES">
                    <InvoicesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="customers"
                element={
                  <ProtectedRoute menuCode="CUSTOMERS">
                    <CustomersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="items"
                element={
                  <ProtectedRoute menuCode="ITEMS">
                    <ItemsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="masters"
                element={
                  <ProtectedRoute menuCode="MASTERS_SETTINGS">
                    <MastersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="company"
                element={
                  <ProtectedRoute menuCode="COMPANY">
                    <CompanyPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="security"
                element={
                  <ProtectedRoute menuCode="SECURITY">
                    <SecurityPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="audit"
                element={
                  <ProtectedRoute menuCode="AUDIT">
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
