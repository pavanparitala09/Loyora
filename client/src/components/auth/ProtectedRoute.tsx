import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

export function ProtectedRoute({
  children,
  withDashboardLayout = true,
}: {
  children: ReactNode;
  withDashboardLayout?: boolean;
}) {
  const { user, business, isLoading, logout } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F3EE] text-[#5F5F59]">
        Loading workspace…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (withDashboardLayout) {
    if (user.accountTypeSelected === false) {
      return <Navigate to="/select-role" replace />;
    }
    if (user.role === 'customer') {
      return <Navigate to="/customer" replace />;
    }
  }

  if (!withDashboardLayout) {
    return <>{children}</>;
  }

  return (
    <DashboardLayout
      businessName={business?.name}
      userEmail={user.email}
      userRole={user.role}
      onLogout={() => {
        void logout();
      }}
    >
      {children}
    </DashboardLayout>
  );
}
