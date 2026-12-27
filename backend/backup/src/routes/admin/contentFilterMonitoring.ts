import { Router } from 'express';
import DashboardInterface from '../../services/filtering/contentFilter/monitoring/DashboardInterface';
import authenticateToken from '../../middleware/auth';
import { requireAdmin, requirePermission, ContentFilterPermissions } from '../../middleware/adminAuth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../../middleware/security/apiEncryptionMiddleware';

const router = Router();
const dashboardInterface = new DashboardInterface();

// Apply security middleware to all routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: false // Allow non-encrypted requests for monitoring flexibility
}));

// Apply authentication and admin authorization to all routes
router.use(authenticateToken);
router.use(requireAdmin);

// Dashboard routes
router.get('/dashboard', 
  requirePermission(ContentFilterPermissions.VIEW_MONITORING),
  dashboardInterface.getDashboard.bind(dashboardInterface)
);

router.get('/metrics/stream', 
  requirePermission(ContentFilterPermissions.VIEW_MONITORING),
  dashboardInterface.getMetricsStream.bind(dashboardInterface)
);

router.get('/metrics/performance', 
  requirePermission(ContentFilterPermissions.VIEW_MONITORING),
  dashboardInterface.getPerformanceMetrics.bind(dashboardInterface)
);

// Alert management routes
router.get('/alerts', 
  requirePermission(ContentFilterPermissions.VIEW_MONITORING),
  dashboardInterface.getActiveAlerts.bind(dashboardInterface)
);

router.post('/alerts', 
  requirePermission(ContentFilterPermissions.MANAGE_ALERTS),
  dashboardInterface.createAlert.bind(dashboardInterface)
);

router.post('/alerts/:alertId/acknowledge', 
  requirePermission(ContentFilterPermissions.MANAGE_ALERTS),
  dashboardInterface.acknowledgeAlert.bind(dashboardInterface)
);

router.post('/alerts/:alertId/resolve', 
  requirePermission(ContentFilterPermissions.MANAGE_ALERTS),
  dashboardInterface.resolveAlert.bind(dashboardInterface)
);

router.get('/alerts/statistics', 
  requirePermission(ContentFilterPermissions.VIEW_MONITORING),
  dashboardInterface.getAlertStatistics.bind(dashboardInterface)
);

router.put('/alerts/thresholds', 
  requirePermission(ContentFilterPermissions.MANAGE_ALERTS),
  dashboardInterface.updateAlertThresholds.bind(dashboardInterface)
);

// User risk analysis routes
router.get('/users/high-risk', 
  requirePermission(ContentFilterPermissions.VIEW_MONITORING),
  dashboardInterface.getHighRiskUsers.bind(dashboardInterface)
);

router.get('/users/:userId/risk-analysis', 
  requirePermission(ContentFilterPermissions.VIEW_MONITORING),
  dashboardInterface.getUserRiskAnalysis.bind(dashboardInterface)
);

// Data export routes
router.get('/export', 
  requirePermission(ContentFilterPermissions.VIEW_MONITORING),
  dashboardInterface.exportData.bind(dashboardInterface)
);

export default router;