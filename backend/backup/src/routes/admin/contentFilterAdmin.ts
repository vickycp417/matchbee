import { Router } from 'express';
import AdminInterface from '../../services/filtering/contentFilter/admin/AdminInterface';
import authenticateToken from '../../middleware/auth';
import { requireAdmin } from '../../middleware/adminAuth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../../middleware/security/apiEncryptionMiddleware';

const router = Router();
const adminInterface = new AdminInterface();

// Apply security middleware to all routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: false // Allow non-encrypted requests for admin flexibility
}));

// Apply authentication and admin authorization to all routes
router.use(authenticateToken);
router.use(requireAdmin);

// Configuration management routes
router.get('/configurations', adminInterface.getConfigurations.bind(adminInterface));
router.get('/configurations/active', adminInterface.getActiveConfiguration.bind(adminInterface));
router.post('/configurations', adminInterface.createConfiguration.bind(adminInterface));
router.put('/configurations/:configId', adminInterface.updateConfiguration.bind(adminInterface));
router.post('/configurations/:configId/activate', adminInterface.activateConfiguration.bind(adminInterface));
router.get('/configurations/:configId/stats', adminInterface.getConfigurationStats.bind(adminInterface));

// Pattern management routes
router.post('/patterns/:type', adminInterface.addPattern.bind(adminInterface));
router.put('/patterns/:type/:patternId', adminInterface.updatePattern.bind(adminInterface));
router.delete('/patterns/:type/:patternId', adminInterface.removePattern.bind(adminInterface));

// A/B testing routes
router.post('/ab-tests', adminInterface.startABTest.bind(adminInterface));
router.post('/ab-tests/:testName/end', adminInterface.endABTest.bind(adminInterface));
router.get('/ab-tests', adminInterface.getABTestResults.bind(adminInterface));

// Utility routes
router.post('/test-pattern', adminInterface.testPattern.bind(adminInterface));

export default router;