import { randomInt } from 'crypto';
import nodemailer from 'nodemailer';
import axios from 'axios';

const otpStore: { [key: string]: { otp: string; expiresAt: number } } = {};
const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes

export const generateOTP = (emailOrPhone: string): string => {
    const otp = String(randomInt(100000, 1000000)); // 6-digit OTP
    otpStore[emailOrPhone] = {
        otp,
        expiresAt: Date.now() + OTP_EXPIRY_MS,
    };
    return otp;
};

// Use Ethereal for free email testing, or your real SMTP in prod
export const sendOtpEmail = async (email: string, otp: string) => {
    try {
        console.log('[OTP] Attempting to send email OTP');
        console.log('[OTP] EMAIL_SERVICE:', process.env.EMAIL_SERVICE || 'gmail');
        console.log('[OTP] EMAIL_USER:', process.env.EMAIL_USER ? '***configured***' : 'NOT SET');
        console.log('[OTP] EMAIL_PASS:', process.env.EMAIL_PASS ? '***configured***' : 'NOT SET');
        
        // For development without email credentials, just log the OTP
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            throw new Error('Email delivery is not configured');
        }
        
        let transporter;
        // Production SMTP
        transporter = nodemailer.createTransport({
            service: process.env.EMAIL_SERVICE || 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
        });

        const info = await transporter.sendMail({
            from: `"No Reply" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'Your OTP Code',
            text: `Your OTP code is ${otp}. It is valid for 5 minutes.`,
        });

        console.log('[OTP] Email sent successfully! Message ID:', info.messageId);
        
        if (process.env.NODE_ENV === 'development') {
            console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
        }
    } catch (error: any) {
        console.error('[OTP] Failed to send email:', error.message);
        throw new Error(`Failed to send OTP email: ${error.message}`);
    }
};

// Free SMS: Use Twilio trial or just log for dev
export const sendOtpSMS = async (phone: string, otp: string) => {
    if (process.env.NODE_ENV === 'development') {
        throw new Error('SMS delivery is not configured');
    }

    // Example: Twilio (requires account and setup)
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !fromNumber) {
        throw new Error('Twilio credentials not set in environment');
    }

    const twilio = require('twilio')(accountSid, authToken);

    await twilio.messages.create({
        body: `Your OTP code is ${otp}`,
        from: fromNumber,
        to: phone,
    });
};

export const verifyOTP = (emailOrPhone: string, otp: string): boolean => {
    const record = otpStore[emailOrPhone];
    if (!record) {
        return false;
    }
    
    if (record.otp === otp && Date.now() < record.expiresAt) {
        delete otpStore[emailOrPhone];
        return true;
    }
    
    return false;
};
