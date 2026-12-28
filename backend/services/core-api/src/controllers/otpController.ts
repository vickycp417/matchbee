import { Request, Response } from 'express';
import { discardOTP, generateOTP, sendOtpEmail, sendOtpSMS, verifyOTP } from '../services/auth/otp';
import { SecureAuthFlow } from '../utils/secureAuthFlow';
import { EncryptedRequest } from '../middleware/security/apiEncryptionMiddleware';

export const sendOtp = async (req: EncryptedRequest, res: Response) => {
    try {
        // Extract secure credentials from encrypted request
        const credentials = SecureAuthFlow.extractSecureCredentials(req);
        const { email, phone } = credentials;
        
        if (!email && !phone) {
            const response = SecureAuthFlow.createSecureResponse(false, null, {
                code: 'OTP_001',
                message: 'Email or phone is required'
            });
            return res.status(400).json(response);
        }
        
        const target = email || phone;
        if (!target) {
            const response = SecureAuthFlow.createSecureResponse(false, null, {
                code: 'OTP_001',
                message: 'Email or phone is required'
            });
            return res.status(400).json(response);
        }
        
        const otp = await generateOTP(target, req.ip);
        try {
            if (email) await sendOtpEmail(email, otp);
            if (phone) await sendOtpSMS(phone, otp);
        } catch (error) {
            await discardOTP(target);
            throw error;
        }

        // Log successful OTP send
        SecureAuthFlow.logAuthAttempt(req, 'otp', true, undefined, 'OTP sent');

        const response = SecureAuthFlow.createSecureResponse(true, {
            message: 'OTP sent successfully'
        });
        res.status(200).json(response);
    } catch (error: any) {
        SecureAuthFlow.handleAuthError(req, res, error, 'otp');
    }
};

export const verifyOtp = async (req: EncryptedRequest, res: Response) => {
    try {
        // Extract secure credentials from encrypted request
        const credentials = SecureAuthFlow.extractSecureCredentials(req);
        const { email, phone, otp } = credentials;
        
        if ((!email && !phone) || !otp) {
            const response = SecureAuthFlow.createSecureResponse(false, null, {
                code: 'OTP_002',
                message: 'Email or phone and OTP are required'
            });
            return res.status(400).json(response);
        }
        
        const target = email || phone;
        if (!target || !otp) {
            const response = SecureAuthFlow.createSecureResponse(false, null, {
                code: 'OTP_002',
                message: 'Email or phone and OTP are required'
            });
            return res.status(400).json(response);
        }
        
        const valid = await verifyOTP(target, otp);
        
        if (valid) {
            // Log successful OTP verification
            SecureAuthFlow.logAuthAttempt(req, 'otp', true, undefined, 'OTP verified');
            
            const response = SecureAuthFlow.createSecureResponse(true, {
                message: 'OTP verified successfully'
            });
            return res.status(200).json(response);
        }
        
        // Log failed OTP verification
        SecureAuthFlow.logAuthAttempt(req, 'otp', false, undefined, 'Invalid OTP');
        
        const response = SecureAuthFlow.createSecureResponse(false, null, {
            code: 'OTP_003',
            message: 'Invalid or expired OTP'
        });
        res.status(400).json(response);
    } catch (error: any) {
        SecureAuthFlow.handleAuthError(req, res, error, 'otp');
    }
};
