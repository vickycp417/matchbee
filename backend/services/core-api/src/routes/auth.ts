import { Router, Request, Response, NextFunction } from 'express';
import {
    register,
    verifyUserOTP,
    refreshToken,
    googleAuth,
    getIn
} from '../controllers/authController';
import { apiEncryptionMiddleware, requireEncryption, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();

// Apply encryption middleware to all auth routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: false // Set to false to allow testing without encryption
}));

// Debug middleware - log all requests to this router
router.use((req: Request, res: Response, next: NextFunction) => {
  console.log('[Auth Router] Request received:', req.method, req.path);
  next();
});

// Basic auth routes without validation for testing
router.post('/register', register);
// OTP routes
router.post('/otp/verify', verifyUserOTP);
// Login endpoint - sends OTP to email or phone
router.post('/getin', getIn);
// Google auth
router.post('/google', googleAuth);
// Token refresh
router.post('/refresh', refreshToken);

export default router;
