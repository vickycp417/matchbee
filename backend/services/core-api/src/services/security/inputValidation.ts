import validator from 'validator';

/**
 * Input Validation & Sanitization Service
 * Prevents NoSQL injection, XSS, and malformed data
 */

export class InputValidationService {
  /**
   * Validate and sanitize message content
   */
  static validateMessage(content: string): {
    valid: boolean;
    sanitized: string;
    error?: string;
  } {
    // Check if content exists
    if (!content || typeof content !== 'string') {
      return {
        valid: false,
        sanitized: '',
        error: 'Message content is required and must be a string'
      };
    }

    // Trim whitespace
    const trimmed = content.trim();

    // Check length (min 1, max 1000)
    if (!validator.isLength(trimmed, { min: 1, max: 1000 })) {
      return {
        valid: false,
        sanitized: '',
        error: 'Message must be between 1 and 1000 characters'
      };
    }

    // Escape HTML/script tags to prevent XSS
    const sanitized = validator.escape(trimmed);

    return {
      valid: true,
      sanitized
    };
  }

  /**
   * Validate email address
   */
  static validateEmail(email: string): {
    valid: boolean;
    normalized?: string;
    error?: string;
  } {
    if (!email || typeof email !== 'string') {
      return {
        valid: false,
        error: 'Email is required'
      };
    }

    const trimmed = email.trim().toLowerCase();

    if (!validator.isEmail(trimmed)) {
      return {
        valid: false,
        error: 'Invalid email format'
      };
    }

    // Normalize email
    const normalized = validator.normalizeEmail(trimmed);

    return {
      valid: true,
      normalized: normalized || trimmed
    };
  }

  /**
   * Validate username/name
   */
  static validateName(name: string): {
    valid: boolean;
    sanitized?: string;
    error?: string;
  } {
    if (!name || typeof name !== 'string') {
      return {
        valid: false,
        error: 'Name is required'
      };
    }

    const trimmed = name.trim();

    // Check length (min 2, max 100)
    if (!validator.isLength(trimmed, { min: 2, max: 100 })) {
      return {
        valid: false,
        error: 'Name must be between 2 and 100 characters'
      };
    }

    // Check if name contains only letters, numbers, spaces, hyphens
    if (!validator.matches(trimmed, /^[a-zA-Z0-9\s\-']+$/)) {
      return {
        valid: false,
        error: 'Name contains invalid characters'
      };
    }

    const sanitized = validator.escape(trimmed);

    return {
      valid: true,
      sanitized
    };
  }

  /**
   * Validate phone number
   */
  static validatePhone(phone: string): {
    valid: boolean;
    sanitized?: string;
    error?: string;
  } {
    if (!phone || typeof phone !== 'string') {
      return {
        valid: false,
        error: 'Phone number is required'
      };
    }

    const trimmed = phone.trim();

    // Check if valid phone number (international format)
    if (!validator.isMobilePhone(trimmed, 'any', { strictMode: false })) {
      return {
        valid: false,
        error: 'Invalid phone number format'
      };
    }

    return {
      valid: true,
      sanitized: trimmed
    };
  }

  /**
   * Validate password strength
   */
  static validatePassword(password: string): {
    valid: boolean;
    strength: 'weak' | 'medium' | 'strong';
    error?: string;
  } {
    if (!password || typeof password !== 'string') {
      return {
        valid: false,
        strength: 'weak',
        error: 'Password is required'
      };
    }

    // Check length (min 8, recommended 12+)
    if (password.length < 8) {
      return {
        valid: false,
        strength: 'weak',
        error: 'Password must be at least 8 characters'
      };
    }

    // Check for uppercase
    const hasUpperCase = /[A-Z]/.test(password);
    // Check for lowercase
    const hasLowerCase = /[a-z]/.test(password);
    // Check for numbers
    const hasNumbers = /\d/.test(password);
    // Check for special characters
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

    let strength: 'weak' | 'medium' | 'strong' = 'weak';
    let checksPass = 0;

    if (hasUpperCase) checksPass++;
    if (hasLowerCase) checksPass++;
    if (hasNumbers) checksPass++;
    if (hasSpecialChar) checksPass++;

    if (password.length >= 12 && checksPass >= 3) {
      strength = 'strong';
    } else if (checksPass >= 2) {
      strength = 'medium';
    }

    // Minimum requirement
    if (!(hasUpperCase && hasLowerCase && hasNumbers)) {
      return {
        valid: false,
        strength,
        error: 'Password must contain uppercase, lowercase, and numbers'
      };
    }

    return {
      valid: true,
      strength
    };
  }

  /**
   * Validate URL
   */
  static validateURL(url: string): {
    valid: boolean;
    error?: string;
  } {
    if (!url || typeof url !== 'string') {
      return {
        valid: false,
        error: 'URL is required'
      };
    }

    if (!validator.isURL(url)) {
      return {
        valid: false,
        error: 'Invalid URL format'
      };
    }

    return {
      valid: true
    };
  }

  /**
   * Validate MongoDB ObjectId
   */
  static validateObjectId(id: string): {
    valid: boolean;
    error?: string;
  } {
    if (!id || typeof id !== 'string') {
      return {
        valid: false,
        error: 'ID is required'
      };
    }

    if (!validator.isMongoId(id)) {
      return {
        valid: false,
        error: 'Invalid ID format'
      };
    }

    return {
      valid: true
    };
  }

  /**
   * Validate integer
   */
  static validateInteger(value: any, options: { min?: number; max?: number } = {}): {
    valid: boolean;
    error?: string;
  } {
    if (value === null || value === undefined) {
      return {
        valid: false,
        error: 'Value is required'
      };
    }

    if (!Number.isInteger(value)) {
      return {
        valid: false,
        error: 'Value must be an integer'
      };
    }

    if (options.min !== undefined && value < options.min) {
      return {
        valid: false,
        error: `Value must be at least ${options.min}`
      };
    }

    if (options.max !== undefined && value > options.max) {
      return {
        valid: false,
        error: `Value must be at most ${options.max}`
      };
    }

    return {
      valid: true
    };
  }

  /**
   * Sanitize object recursively (prevent NoSQL injection)
   */
  static sanitizeObject(obj: any): any {
    if (obj === null || obj === undefined) {
      return obj;
    }

    // Handle arrays
    if (Array.isArray(obj)) {
      return obj.map(item => this.sanitizeObject(item));
    }

    // Handle objects
    if (typeof obj === 'object') {
      const sanitized: any = {};

      for (const key in obj) {
        // Remove keys that start with $ (MongoDB injection attempt)
        if (key.startsWith('$')) {
          console.warn(`[InputValidationService] Removing suspicious key: ${key}`);
          continue;
        }

        // Sanitize nested objects
        sanitized[key] = this.sanitizeObject(obj[key]);
      }

      return sanitized;
    }

    // Handle strings
    if (typeof obj === 'string') {
      return validator.escape(obj);
    }

    return obj;
  }

  /**
   * Validate enum value
   */
  static validateEnum(value: string, allowedValues: string[]): {
    valid: boolean;
    error?: string;
  } {
    if (!value || typeof value !== 'string') {
      return {
        valid: false,
        error: 'Value is required'
      };
    }

    if (!allowedValues.includes(value)) {
      return {
        valid: false,
        error: `Value must be one of: ${allowedValues.join(', ')}`
      };
    }

    return {
      valid: true
    };
  }
}

export default InputValidationService;
