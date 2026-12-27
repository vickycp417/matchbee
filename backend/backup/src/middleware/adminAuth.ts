import { Request, Response, NextFunction } from 'express';

interface JwtPayload {
  id?: string;
  email: string;
  [key: string]: any;
}

export interface AdminUser {
  id: string;
  email: string;
  role: 'admin' | 'super_admin' | 'moderator';
  permissions: string[];
}

// Use the existing JwtPayload from auth.ts and cast when needed

/**
 * Middleware to require admin privileges
 */
export const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: 'Authentication required'
    });
    return;
  }

  const user = req.user as JwtPayload & { role?: string };
  const adminRoles = ['admin', 'super_admin'];
  if (!user.role || !adminRoles.includes(user.role)) {
    res.status(403).json({
      success: false,
      error: 'Admin privileges required'
    });
    return;
  }

  next();
};

/**
 * Middleware to require super admin privileges
 */
export const requireSuperAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: 'Authentication required'
    });
    return;
  }

  const user = req.user as JwtPayload & { role?: string };
  if (user.role !== 'super_admin') {
    res.status(403).json({
      success: false,
      error: 'Super admin privileges required'
    });
    return;
  }

  next();
};

/**
 * Middleware to check specific permissions
 */
export const requirePermission = (permission: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    const user = req.user as JwtPayload & { permissions?: string[] };
    if (!user.permissions || !user.permissions.includes(permission)) {
      res.status(403).json({
        success: false,
        error: `Permission required: ${permission}`
      });
      return;
    }

    next();
  };
};

/**
 * Content filter specific permissions
 */
export const ContentFilterPermissions = {
  VIEW_CONFIGURATIONS: 'content_filter:view_configurations',
  MANAGE_CONFIGURATIONS: 'content_filter:manage_configurations',
  MANAGE_PATTERNS: 'content_filter:manage_patterns',
  START_AB_TESTS: 'content_filter:start_ab_tests',
  VIEW_MONITORING: 'content_filter:view_monitoring',
  MANAGE_ALERTS: 'content_filter:manage_alerts'
} as const;

/**
 * Admin authentication middleware - requires admin or super_admin role
 */
export const adminAuthMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: 'Authentication required'
    });
    return;
  }

  const user = req.user as JwtPayload & { role?: string };
  const adminRoles = ['admin', 'super_admin'];
  if (!user.role || !adminRoles.includes(user.role)) {
    res.status(403).json({
      success: false,
      error: 'Admin privileges required'
    });
    return;
  }

  next();
};

/**
 * Support authentication middleware - requires admin, super_admin, or moderator role
 */
export const supportAuthMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: 'Authentication required'
    });
    return;
  }

  const user = req.user as JwtPayload & { role?: string };
  const supportRoles = ['admin', 'super_admin', 'moderator'];
  if (!user.role || !supportRoles.includes(user.role)) {
    res.status(403).json({
      success: false,
      error: 'Support privileges required'
    });
    return;
  }

  next();
};

/**
 * Public monitoring middleware - allows access to basic health metrics
 */
export const publicMonitoringMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // This middleware allows public access to basic monitoring endpoints
  // No authentication required for health checks
  next();
};