import { Router } from 'express';
import {
    register,
    verifyUserOTP,
    getIn,
    refreshToken,
    googleAuth
} from '../controllers/authController';
import { validateGetIn, validateUserSignup, validateGoogleAuth } from '../middleware/validation';
import { apiEncryptionMiddleware, requireEncryption, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();

// Apply encryption middleware to all auth routes
router.use(addEncryptionHeaders());
router.use(apiEncryptionMiddleware({
    enabled: true,
    encryptResponses: true,
    encryptRequests: true,
    requireEncryption: true
}));

// Basic auth routes with encryption
router.post('/register', requireEncryption(), validateUserSignup, register);
// OTP routes with encryption
router.post('/otp/verify', requireEncryption(), verifyUserOTP);
router.post('/getin', requireEncryption(), validateGetIn, getIn);
// Google auth with encryption
router.post('/google', requireEncryption(), validateGoogleAuth, googleAuth);
// Token refresh with encryption
router.post('/refresh', requireEncryption(), refreshToken);

export default router;