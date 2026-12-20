import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Button } from '@/components/ui/Button';

export function AdminRoute({ children }: { children: ReactNode }) {
  const { user, isLoading, logout } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F3EE] text-sm text-[#5F5F59]">
        Verifying admin access…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const isAdmin = user.role === 'super_admin';

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F3EE] px-4">
        <div className="max-w-md space-y-4 rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-600" />
          <h1 className="font-display text-2xl font-extrabold text-[#111111]">Access Denied</h1>
          <p className="text-sm text-[#5F5F59]">
            This admin dashboard is restricted exclusively to the authorized platform administrator.
            Signed in as <strong>{user.email}</strong>.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link to={user.role === 'customer' ? '/customer' : '/dashboard'}>
              <Button variant="primary" size="sm">
                Go to My Dashboard
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={() => void logout()}>
              Sign out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <AdminLayout>{children}</AdminLayout>;
}
