import { Router } from 'express';
import { sendOtp, verifyOtp } from '../controllers/otpController';
import { apiEncryptionMiddleware, requireEncryption, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();

// Apply encryption middleware to all OTP routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  requireEncryption: true
}));

// OTP routes with encryption - sensitive operations require encryption
router.post('/send-otp', requireEncryption(), sendOtp);
router.post('/verify-otp', requireEncryption(), verifyOtp);

export default router;
