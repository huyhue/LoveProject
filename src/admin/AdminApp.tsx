import { useEffect, useState } from 'react';
import { AdminLayout, AdminSectionId } from './components/AdminLayout';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminToastProvider } from './components/AdminToastProvider';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { ContentModerationPage } from './pages/ContentModerationPage';
import { ExpensesRecapPage } from './pages/ExpensesRecapPage';
import { NotificationsCronPage } from './pages/NotificationsCronPage';
import { SpacesManagerPage } from './pages/SpacesManagerPage';
import { AdminSpaceSummary, createAdminApiClient } from './services/adminApiClient';

export function AdminPortalShell() {
  const { status, accessToken, adminUser, signOut } = useAdminAuth();
  const [activeSection, setActiveSection] = useState<AdminSectionId>('overview');
  const [spaces, setSpaces] = useState<AdminSpaceSummary[]>([]);

  useEffect(() => {
    if (status !== 'authenticated' || !accessToken) return;
    let active = true;
    void createAdminApiClient(accessToken)
      .listSpaces()
      .then((res) => {
        if (active) setSpaces(res.spaces);
      })
      .catch(() => {
        // Ignore silent preload failures for Command Palette
      });
    return () => {
      active = false;
    };
  }, [status, accessToken]);

  if (status !== 'authenticated' || !adminUser || !accessToken) {
    return <AdminLoginView />;
  }

  const isSuperAdmin = adminUser.role === 'super_admin';

  return (
    <AdminLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      adminUser={adminUser}
      accessToken={accessToken}
      spaces={spaces}
      onSignOut={() => void signOut()}
    >
      {activeSection === 'overview' && (
        <AdminDashboardPage accessToken={accessToken} onNavigate={setActiveSection} />
      )}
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
      <AdminToastProvider>
        <AdminPortalShell />
      </AdminToastProvider>
    </AdminAuthProvider>
  );
}

export default AdminApp;
