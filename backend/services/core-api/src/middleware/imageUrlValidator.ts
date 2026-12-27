/**
 * Image URL Validator Middleware
 * Ensures all image URLs stored are valid HTTPS/HTTP CDN URLs
 * Prevents invalid file:// and placeholder URLs
 */

import Logger from '../utils/logger';

const logger = new Logger('ImageUrlValidator');

/**
 * Valid image URL pattern
 * - Must start with http:// or https://
 * - Must not contain file:// (local file URLs)
 * - Must not contain invalid domains like via.placeholder.com
 */
const VALID_URL_PATTERN = /^https?:\/\/.+\..+/;
const INVALID_PATTERNS = [/^file:\/\//i, /placeholder/i];

/**
 * Check if an image URL is valid
 */
export function isValidImageUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') {
    return false;
  }

  // Check for invalid patterns first
  for (const pattern of INVALID_PATTERNS) {
    if (pattern.test(url)) {
      logger.warn(`❌ Invalid image URL pattern detected: ${url}`);
      return false;
    }
  }

  // Check for valid pattern
  if (!VALID_URL_PATTERN.test(url)) {
    logger.warn(`❌ Image URL does not match valid pattern: ${url}`);
    return false;
  }

  return true;
}

/**
 * Validate and filter image URLs from an array
 * Removes invalid URLs and logs warnings
 */
export function sanitizeImageUrls(urls: (string | null | undefined)[]): string[] {
  const validUrls: string[] = [];
  const invalidUrls: string[] = [];

  for (const url of urls) {
    if (isValidImageUrl(url)) {
      validUrls.push(url as string);
    } else if (url) {
      invalidUrls.push(url);
    }
  }

  if (invalidUrls.length > 0) {
    logger.warn(`🔍 Removed ${invalidUrls.length} invalid image URLs`, { invalidUrls });
  }

  return validUrls;
}

/**
 * Middleware to validate profile pictures in request
 */
export function validateImageUrls() {
  return (req: any, res: any, next: any) => {
    // Check for profilePictures in request body
    if (req.body?.profilePictures && Array.isArray(req.body.profilePictures)) {
      const originalCount = req.body.profilePictures.length;
      req.body.profilePictures = sanitizeImageUrls(req.body.profilePictures);

      if (req.body.profilePictures.length < originalCount) {
        logger.warn(`🧹 Cleaned profile pictures: removed ${originalCount - req.body.profilePictures.length} invalid URLs`, {
          userId: req.user?.id,
        });
      }
    }

    next();
  };
}

/**
 * Generate placeholder image URL as fallback
 * Uses a legitimate placeholder service
 */
export function getPlaceholderImageUrl(seed: string = 'default'): string {
  // Using lorempicsum.com as a reliable placeholder service
  // Provides random but consistent placeholder images based on seed
  return `https://picsum.photos/400/400?random=${encodeURIComponent(seed)}`;
}

/**
 * Fallback for when image upload fails
 * Returns a placeholder URL or a default avatar
 */
export function getImageFallback(): string {
  // Return a verified working placeholder service
  // Using unsplash random images as fallback (reliable CDN)
  return 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop';
}
