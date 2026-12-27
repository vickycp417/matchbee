import { Request, Response, NextFunction } from 'express';
import { UserModes } from '../models/UserModes';

// Extend Request interface to include user (matching auth middleware)
interface AuthenticatedRequest extends Request {
  user?: {
    id?: string;
    email: string;
    [key: string]: any;
  };
}

/**
 * Middleware to validate backdoor access
 * Ensures user has backdoor mode enabled and is in backdoor mode
 */
export const validateBackdoorAccess = async (
  req: AuthenticatedRequest, 
  res: Response, 
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: 'User not authenticated',
        code: 'AUTH_REQUIRED'
      });
    }

    // Get user modes from database
    const userModes = await UserModes.findOne({ userId });
    
    if (!userModes) {
      return res.status(404).json({
        success: false,
        message: 'User modes not found',
        error: 'User mode configuration does not exist',
        code: 'USER_MODES_NOT_FOUND'
      });
    }

    // Check if backdoor mode is enabled
    if (!userModes.modes?.backdoor) {
      return res.status(403).json({
        success: false,
        message: 'Backdoor mode not enabled',
        error: 'Please enable backdoor mode first via /api/modes/toggle',
        code: 'BACKDOOR_NOT_ENABLED',
        hint: 'Use PATCH /api/modes/toggle with {"mode": "backdoor", "enable": true}'
      });
    }

    // Check if user is currently in backdoor mode
    if (userModes.currentActiveMode !== 'backdoor') {
      return res.status(403).json({
        success: false,
        message: 'Not in backdoor mode',
        error: 'Please switch to backdoor mode first',
        code: 'NOT_IN_BACKDOOR_MODE',
        currentMode: userModes.currentActiveMode,
        hint: 'Use PATCH /api/modes/switch with {"mode": "backdoor"}'
      });
    }

    // Check if backdoor profile is set up
    if (!userModes.setupCompleted?.backdoor) {
      return res.status(400).json({
        success: false,
        message: 'Backdoor profile not set up',
        error: 'Please complete backdoor profile setup first',
        code: 'BACKDOOR_PROFILE_NOT_SETUP',
        hint: 'Use POST /api/modes/setup/backdoor to complete setup'
      });
    }

    // All checks passed, proceed to next middleware/route
    next();
    
  } catch (error) {
    console.error('Backdoor middleware error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error validating backdoor access',
      error: 'Internal server error',
      code: 'SERVER_ERROR'
    });
  }
};

/**
 * Optional middleware to log backdoor access for security monitoring
 */
export const logBackdoorAccess = (
  req: AuthenticatedRequest, 
  res: Response, 
  next: NextFunction
) => {
  const userId = req.user?.id;
  const endpoint = req.originalUrl;
  const method = req.method;
  const timestamp = new Date().toISOString();
  
  console.log(`[BACKDOOR ACCESS] ${timestamp} - User ${userId} - ${method} ${endpoint}`);
  
  next();
};