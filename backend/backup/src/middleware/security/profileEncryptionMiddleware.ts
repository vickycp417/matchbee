import { Request, Response, NextFunction } from 'express';
import { profileEncryptionService } from '../../services/security/encryption/profileEncryptionService';

export interface ProfileEncryptedRequest extends Request {
  encryptedProfile?: any;
  originalProfile?: any;
  profileEncryptionEnabled?: boolean;
}

export interface ProfileEncryptionOptions {
  enabled: boolean;
  encryptRequestProfiles?: boolean;
  encryptResponseProfiles?: boolean;
  skipRoutes?: string[];
  profileFields?: string[];
  logSanitized?: boolean;
}

const defaultOptions: ProfileEncryptionOptions = {
  enabled: true,
  encryptRequestProfiles: true,
  encryptResponseProfiles: true,
  skipRoutes: ['/health', '/api/health'],
  profileFields: ['profile', 'user', 'match', 'candidate'],
  logSanitized: true
};

/**
 * Middleware to handle profile data encryption for matching and dating routes
 */
export function profileEncryptionMiddleware(options: Partial<ProfileEncryptionOptions> = {}) {
  const config = { ...defaultOptions, ...options };

  return async (req: ProfileEncryptedRequest, res: Response, next: NextFunction) => {
    try {
      // Skip encryption for certain routes
      if (shouldSkipProfileEncryption(req, config)) {
        req.profileEncryptionEnabled = false;
        return next();
      }

      req.profileEncryptionEnabled = true;

      // Handle request profile encryption
      if (config.encryptRequestProfiles && req.body) {
        await handleRequestProfileEncryption(req, config);
      }

      // Handle response profile encryption
      if (config.encryptResponseProfiles) {
        setupResponseProfileEncryption(req, res, config);
      }

      next();
    } catch (error) {
      console.error('Profile encryption middleware error:', error);
      
      // Log security event with sanitized data
      logProfileSecurityEvent(req, 'profile_encryption_error', {
        error: error instanceof Error ? error.message : 'Unknown error',
        path: req.path,
        method: req.method
      });

      return res.status(400).json({
        success: false,
        error: {
          code: 'PROFILE_ENC_001',
          message: 'Profile data processing failed',
          timestamp: Date.now()
        }
      });
    }
  };
}

/**
 * Handle request profile data encryption
 */
async function handleRequestProfileEncryption(
  req: ProfileEncryptedRequest, 
  config: ProfileEncryptionOptions
): Promise<void> {
  const profileFields = config.profileFields || [];
  
  for (const fieldName of profileFields) {
    if (req.body[fieldName]) {
      // Store original profile data
      if (!req.originalProfile) {
        req.originalProfile = {};
      }
      req.originalProfile[fieldName] = req.body[fieldName];

      // Encrypt profile data
      req.body[fieldName] = await profileEncryptionService.encryptProfileData(req.body[fieldName]);
    }
  }

  // Handle nested profile data in arrays
  if (req.body.profiles && Array.isArray(req.body.profiles)) {
    req.originalProfile = req.originalProfile || {};
    req.originalProfile.profiles = req.body.profiles;
    
    req.body.profiles = await Promise.all(
      req.body.profiles.map((profile: any) => profileEncryptionService.encryptProfileData(profile))
    );
  }

  // Handle matching data encryption
  if (req.body.matchingData) {
    req.originalProfile = req.originalProfile || {};
    req.originalProfile.matchingData = req.body.matchingData;
    
    req.body.matchingData = await profileEncryptionService.encryptMatchingData(req.body.matchingData);
  }
}

/**
 * Setup response profile encryption by overriding res.json
 */
function setupResponseProfileEncryption(
  req: ProfileEncryptedRequest, 
  res: Response, 
  config: ProfileEncryptionOptions
): void {
  const originalJson = res.json.bind(res);

  res.json = function(data: any): Response {
    // Skip encryption for error responses or if encryption is disabled
    if (!req.profileEncryptionEnabled || res.statusCode >= 400) {
      return originalJson(data);
    }

    // Encrypt profile data in response
    encryptResponseProfileData(data, config)
      .then((encryptedData) => {
          // Add profile encryption headers
          res.set({
            'X-Profile-Encrypted': 'true',
            'X-Profile-Encryption-Version': '1.0',
            'X-Sensitive-Data-Protected': 'true'
          });

          return originalJson(encryptedData);
        })
        .catch((error) => {
          console.error('Response profile encryption failed:', error);
          
          // Log security event
          logProfileSecurityEvent(req, 'response_profile_encryption_error', {
            error: error instanceof Error ? error.message : 'Unknown error',
            path: req.path
          });

          return originalJson({
            success: false,
            error: {
              code: 'PROFILE_ENC_002',
              message: 'Profile response processing failed',
              timestamp: Date.now()
            }
          });
        })
        .catch((error) => {
          console.error('Response profile encryption failed:', error);
          originalJson({
            success: false,
            error: {
              code: 'PROFILE_ENC_002',
              message: 'Profile response processing failed',
              timestamp: Date.now()
            }
          });
        });

    return res;
  };
}

/**
 * Encrypt profile data in response
 */
async function encryptResponseProfileData(data: any, config: ProfileEncryptionOptions): Promise<any> {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const encryptedData = { ...data };
  const profileFields = config.profileFields || [];

  // Encrypt profile fields in response
  for (const fieldName of profileFields) {
    if (encryptedData[fieldName]) {
      encryptedData[fieldName] = await profileEncryptionService.encryptProfileData(encryptedData[fieldName]);
    }
  }

  // Handle arrays of profiles
  if (encryptedData.profiles && Array.isArray(encryptedData.profiles)) {
    encryptedData.profiles = await Promise.all(
      encryptedData.profiles.map((profile: any) => profileEncryptionService.encryptProfileData(profile))
    );
  }

  // Handle matches array
  if (encryptedData.matches && Array.isArray(encryptedData.matches)) {
    encryptedData.matches = await Promise.all(
      encryptedData.matches.map(async (match: any) => {
        if (match.user) {
          match.user = await profileEncryptionService.encryptProfileData(match.user);
        }
        return match;
      })
    );
  }

  // Handle recommendations array
  if (encryptedData.recommendations && Array.isArray(encryptedData.recommendations)) {
    encryptedData.recommendations = await Promise.all(
      encryptedData.recommendations.map((profile: any) => profileEncryptionService.encryptProfileData(profile))
    );
  }

  // Handle user data in various response structures
  if (encryptedData.user) {
    encryptedData.user = await profileEncryptionService.encryptProfileData(encryptedData.user);
  }

  if (encryptedData.data && encryptedData.data.user) {
    encryptedData.data.user = await profileEncryptionService.encryptProfileData(encryptedData.data.user);
  }

  return encryptedData;
}

/**
 * Check if profile encryption should be skipped for this request
 */
function shouldSkipProfileEncryption(req: ProfileEncryptedRequest, config: ProfileEncryptionOptions): boolean {
  if (!config.enabled) {
    return true;
  }

  // Skip certain routes
  if (config.skipRoutes?.some(route => req.path.startsWith(route))) {
    return true;
  }

  // Skip GET requests that don't contain profile data
  if (req.method === 'GET' && !req.query.includeProfile) {
    return false; // Still encrypt response profiles
  }

  return false;
}

/**
 * Log profile security events for monitoring
 */
function logProfileSecurityEvent(req: ProfileEncryptedRequest, eventType: string, details: any): void {
  const securityEvent = {
    timestamp: new Date().toISOString(),
    eventType,
    path: req.path,
    method: req.method,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    userId: (req as any).user?.id,
    details: {
      ...details,
      // Sanitize any profile data in details
      profileData: req.originalProfile ? 
        profileEncryptionService.sanitizeForLogging(req.originalProfile) : 
        undefined
    }
  };

  // In production, this should be sent to a proper logging service
  console.log('Profile Security Event:', JSON.stringify(securityEvent));
}

/**
 * Middleware to decrypt profile data for internal processing
 */
export function profileDecryptionMiddleware() {
  return async (req: ProfileEncryptedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.profileEncryptionEnabled) {
        return next();
      }

      const profileFields = ['profile', 'user', 'match', 'candidate'];
      
      // Decrypt profile fields in request body
      for (const fieldName of profileFields) {
        if (req.body[fieldName]) {
          req.body[fieldName] = await profileEncryptionService.decryptProfileData(req.body[fieldName]);
        }
      }

      // Decrypt arrays of profiles
      if (req.body.profiles && Array.isArray(req.body.profiles)) {
        req.body.profiles = await Promise.all(
          req.body.profiles.map((profile: any) => profileEncryptionService.decryptProfileData(profile))
        );
      }

      // Decrypt matching data
      if (req.body.matchingData) {
        req.body.matchingData = await profileEncryptionService.decryptMatchingData(req.body.matchingData);
      }

      next();
    } catch (error) {
      console.error('Profile decryption middleware error:', error);
      
      logProfileSecurityEvent(req, 'profile_decryption_error', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return res.status(400).json({
        success: false,
        error: {
          code: 'PROFILE_DEC_001',
          message: 'Profile data decryption failed',
          timestamp: Date.now()
        }
      });
    }
  };
}

/**
 * Get profile encryption status for monitoring
 */
export function getProfileEncryptionStatus() {
  return {
    service: profileEncryptionService.getEncryptionStats(),
    timestamp: new Date().toISOString()
  };
}