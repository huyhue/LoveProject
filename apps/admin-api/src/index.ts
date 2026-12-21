import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { getAdminEnv } from './config/env';
import { createHttpRouter } from './lib/httpRouter';
import { requireAdmin } from './middleware/requireAdmin';
import { handleListAuditLogs } from './routes/audit';
import {
  handleBulkDeleteContent,
  handleDeleteContentItem,
  handleListContent,
} from './routes/content';
import { handleExportExpenses, handleGetExpenseSummary } from './routes/expenses';
import { handleTestNotification, handleTriggerCron } from './routes/notify';
import { handleGetAnalytics, handleGetHealth, handleGetOverview } from './routes/overview';
import {
  handleGetSpaceDetail,
  handleListSpaces,
  handleResetSpacePasscode,
  handleUpdateSpace,
} from './routes/spaces';

export function createAdminApiRouter() {
  const router = createHttpRouter();

  router.use(requireAdmin);

  router.get('/api/admin/health', handleGetHealth);
  router.get('/api/admin/overview', handleGetOverview);
  router.get('/api/admin/analytics', handleGetAnalytics);

  router.get('/api/admin/spaces', handleListSpaces);
  router.get('/api/admin/spaces/:id', handleGetSpaceDetail);
  router.patch('/api/admin/spaces/:id', handleUpdateSpace);
  router.post('/api/admin/spaces/:id/reset-passcode', handleResetSpacePasscode);

  router.get('/api/admin/content/:resource', handleListContent);
  router.post('/api/admin/content/:resource/bulk-delete', handleBulkDeleteContent);
  router.delete('/api/admin/content/:resource/:id', handleDeleteContentItem);

  router.get('/api/admin/expenses/summary', handleGetExpenseSummary);
  router.get('/api/admin/expenses/export', handleExportExpenses);

  router.post('/api/admin/notify/test', handleTestNotification);
  router.post('/api/admin/cron/run', handleTriggerCron);

  router.get('/api/admin/audit-logs', handleListAuditLogs);

  return router;
}

const isEntryModule =
  typeof process !== 'undefined' &&
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryModule) {
  const env = getAdminEnv();
  const router = createAdminApiRouter();
  const server = createServer((req, res) => {
    void router.handle(req, res);
  });

  server.listen(env.port, () => {
    console.log(`[admin-api] Listening on http://localhost:${env.port}`);
  });
}
