import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';

interface JwtPayload {
  id?: string;
  email: string;
  [key: string]: any;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
        return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as JwtPayload;
        console.log('Decoded JWT:', decoded); // Debug log
        
        // If the token doesn't have an ID, try to find the user by email
        if (!decoded.id && decoded.email) {
            const user = await User.findOne({ email: decoded.email });
            if (user) {
                decoded.id = user._id.toString();
            }
        }
        
        req.user = decoded;
        next();
    } catch (error: any) {
        console.error('JWT verification error:', error);
        
        // Handle specific JWT errors
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ 
                message: 'Token expired',
                code: 'TOKEN_EXPIRED',
                expiredAt: error.expiredAt
            });
        } else if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ 
                message: 'Invalid token',
                code: 'INVALID_TOKEN'
            });
        } else {
            return res.status(401).json({ 
                message: 'Token verification failed',
                code: 'TOKEN_ERROR'
            });
        }
    }
};

export default authMiddleware;