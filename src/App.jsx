import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PosPage from './pages/PosPage';
import TransactionsPage from './pages/TransactionsPage';
import MaterialsPage from './pages/MaterialsPage';
import ProductsPage from './pages/ProductsPage';
import OperationsPage from './pages/OperationsPage';
import ReportsPage from './pages/ReportsPage';
import UsersPage from './pages/UsersPage';
import SettingsPage from './pages/SettingsPage';

function RootRedirect() {
  const { isAdmin } = useAuth();
  return <Navigate to={isAdmin ? '/dashboard' : '/pos'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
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
                <Route index element={<RootRedirect />} />

                {/* Akses Admin & Kasir */}
                <Route
                  path="pos"
                  element={
                    <ProtectedRoute allowedRoles={['admin', 'kasir']}>
                      <PosPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="transactions"
                  element={
                    <ProtectedRoute allowedRoles={['admin', 'kasir']}>
                      <TransactionsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Akses Khusus Admin (Struktur Ringkas) */}
                <Route
                  path="dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="materials"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <MaterialsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="products"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <ProductsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="operations"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <OperationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="reports"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <ReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="users"
                  element={
                    <ProtectedRoute allowedRoles={['admin']} requireOwner>
                      <UsersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="settings"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Redirect rute lama ke rute baru yang digabung */}
                <Route path="ingredients" element={<Navigate to="/materials" replace />} />
                <Route path="purchases" element={<Navigate to="/materials" replace />} />
                <Route path="production" element={<Navigate to="/operations" replace />} />
                <Route path="hpp-simulation" element={<Navigate to="/operations" replace />} />
                <Route path="product-stock" element={<Navigate to="/pos" replace />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
