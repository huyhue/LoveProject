import { useState } from 'react';
import { AdminLayout, AdminSectionId } from './components/AdminLayout';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { ContentModerationPage } from './pages/ContentModerationPage';
import { ExpensesRecapPage } from './pages/ExpensesRecapPage';
import { NotificationsCronPage } from './pages/NotificationsCronPage';
import { SpacesManagerPage } from './pages/SpacesManagerPage';

export function AdminPortalShell() {
  const { status, accessToken, adminUser, signOut } = useAdminAuth();
  const [activeSection, setActiveSection] = useState<AdminSectionId>('overview');

  if (status !== 'authenticated' || !adminUser || !accessToken) {
    return <AdminLoginView />;
  }

  const isSuperAdmin = adminUser.role === 'super_admin';

  return (
    <AdminLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      adminUser={adminUser}
      onSignOut={() => void signOut()}
    >
      {activeSection === 'overview' && <AdminDashboardPage accessToken={accessToken} />}
      {activeSection === 'spaces' && (
        <SpacesManagerPage accessToken={accessToken} isSuperAdmin={isSuperAdmin} />
      )}
      {activeSection === 'content' && (
        <ContentModerationPage accessToken={accessToken} isSuperAdmin={isSuperAdmin} />
      )}
      {activeSection === 'expenses' && <ExpensesRecapPage accessToken={accessToken} />}
      {activeSection === 'notifications' && (
        <NotificationsCronPage accessToken={accessToken} isSuperAdmin={isSuperAdmin} />
      )}
      {activeSection === 'audit' && <AuditLogsPage accessToken={accessToken} />}
    </AdminLayout>
  );
}

export function AdminApp() {
  return (
    <AdminAuthProvider>
      <AdminPortalShell />
    </AdminAuthProvider>
  );
}

export default AdminApp;
