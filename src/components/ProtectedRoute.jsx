import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Loader2 } from 'lucide-react';

export function ProtectedRoute({ children, allowedRoles, requireOwner = false }) {
  const { user, profile, loading, isOwnerIkka } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FBFF] dark:bg-[#0B1120] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-sky-500 dark:text-sky-300 animate-spin" strokeWidth={1.75} />
        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
          Memuat sesi Kasilaku...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const role = profile?.role || 'kasir';

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={role === 'admin' ? '/dashboard' : '/pos'} replace />;
  }

  if (requireOwner && !isOwnerIkka) {
    return <Navigate to={role === 'admin' ? '/dashboard' : '/pos'} replace />;
  }

  return children;
}
