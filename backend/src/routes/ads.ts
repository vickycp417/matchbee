import express from 'express';
import authenticateToken from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = express.Router();

// Apply API encryption middleware to all ad routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // Encrypt all ad routes
  skipMethods: ['OPTIONS']
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// Track ad impression
router.post('/impression/:adId', authenticateToken, async (req, res) => {
    try {
        const { adId } = req.params;
        const userId = (req as any).user?.id;
        
        const AdService = (await import('../services/ads/adService')).default;
        await AdService.trackAdImpression(adId, userId);
        
        res.status(200).json({ message: 'Impression tracked' });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
});

// Track ad click
router.post('/click/:adId', authenticateToken, async (req, res) => {
    try {
        const { adId } = req.params;
        const userId = (req as any).user?.id;
        
        const AdService = (await import('../services/ads/adService')).default;
        await AdService.trackAdClick(adId, userId);
        
        res.status(200).json({ message: 'Click tracked' });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
});

export default router;