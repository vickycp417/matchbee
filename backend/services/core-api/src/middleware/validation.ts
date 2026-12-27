import { body, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';

export const validateUserSignup = [
    body('name')
        .trim()
        .isLength({ min: 2 })
        .withMessage('Name must be at least 2 characters long'),
    
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please enter a valid email'),
    
    body('password')
        .isLength({ min: 6 })
        .withMessage('Password must be at least 6 characters long'),

    (req: Request, res: Response, next: NextFunction) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        next();
    }
];


// Validation for GetIn: requires either email or phone
export const validateGetIn = [
    (req: Request, res: Response, next: NextFunction) => {
        const { email, phone } = req.body;
        if (!email && !phone) {
            return res.status(400).json({ errors: [{ msg: 'Email or phone number is required' }] });
        }
        if (email && typeof email === 'string') {
            // Optionally, add email format validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                return res.status(400).json({ errors: [{ msg: 'Invalid email format' }] });
            }
        }
        if (phone && typeof phone === 'string') {
            // Optionally, add phone format validation (simple example)
            const phoneRegex = /^[0-9]{10,15}$/;
            if (!phoneRegex.test(phone)) {
                return res.status(400).json({ errors: [{ msg: 'Invalid phone number format' }] });
            }
        }
        next();
    }
];

// Validation for Google Auth
export const validateGoogleAuth = [
    body('idToken')
        .notEmpty()
        .withMessage('Firebase ID token is required'),
    
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please enter a valid email'),
    
    body('name')
        .optional()
        .trim()
        .isLength({ min: 1 })
        .withMessage('Name must not be empty if provided'),

    (req: Request, res: Response, next: NextFunction) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ 
                success: false,
                message: 'Validation failed',
                errors: errors.array() 
            });
        }
        next();
    }
];
