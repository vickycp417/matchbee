/**
 * Input Validation Middleware
 * Validates and sanitizes user input to prevent injection attacks
 */

import { Request, Response, NextFunction } from 'express';
import validator from 'validator';
import { SecurityErrorCodes } from '../../types/security';

interface ValidationRequest extends Request {
  validatedBody?: any;
  validatedQuery?: any;
  validatedParams?: any;
}

interface ValidationRule {
  field: string;
  type: 'string' | 'number' | 'boolean' | 'email' | 'url' | 'uuid' | 'date' | 'array' | 'object';
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  allowedValues?: any[];
  sanitize?: boolean;
  customValidator?: (value: any) => boolean;
  customSanitizer?: (value: any) => any;
}

interface ValidationSchema {
  body?: ValidationRule[];
  query?: ValidationRule[];
  params?: ValidationRule[];
}

interface ValidationOptions {
  enableValidation?: boolean;
  sanitizeInput?: boolean;
  strictMode?: boolean;
  allowUnknownFields?: boolean;
}

class InputValidator {
  public validateField(value: any, rule: ValidationRule): { valid: boolean; sanitized?: any; error?: string } {
    try {
      // Check if field is required
      if (rule.required && (value === undefined || value === null || value === '')) {
        return { valid: false, error: `${rule.field} is required` };
      }

      // Skip validation if field is not required and empty
      if (!rule.required && (value === undefined || value === null || value === '')) {
        return { valid: true, sanitized: value };
      }

      let sanitizedValue = value;

      // Type validation and sanitization
      switch (rule.type) {
        case 'string':
          if (typeof value !== 'string') {
            return { valid: false, error: `${rule.field} must be a string` };
          }
          
          if (rule.sanitize) {
            sanitizedValue = this.sanitizeString(value);
          }
          
          if (rule.minLength && sanitizedValue.length < rule.minLength) {
            return { valid: false, error: `${rule.field} must be at least ${rule.minLength} characters` };
          }
          
          if (rule.maxLength && sanitizedValue.length > rule.maxLength) {
            return { valid: false, error: `${rule.field} must be at most ${rule.maxLength} characters` };
          }
          
          if (rule.pattern && !rule.pattern.test(sanitizedValue)) {
            return { valid: false, error: `${rule.field} format is invalid` };
          }
          
          break;

        case 'number':
          const numValue = typeof value === 'string' ? parseFloat(value) : value;
          
          if (isNaN(numValue) || typeof numValue !== 'number') {
            return { valid: false, error: `${rule.field} must be a number` };
          }
          
          sanitizedValue = numValue;
          
          if (rule.min !== undefined && numValue < rule.min) {
            return { valid: false, error: `${rule.field} must be at least ${rule.min}` };
          }
          
          if (rule.max !== undefined && numValue > rule.max) {
            return { valid: false, error: `${rule.field} must be at most ${rule.max}` };
          }
          
          break;

        case 'boolean':
          if (typeof value === 'string') {
            sanitizedValue = value.toLowerCase() === 'true';
          } else if (typeof value !== 'boolean') {
            return { valid: false, error: `${rule.field} must be a boolean` };
          }
          break;

        case 'email':
          if (typeof value !== 'string' || !validator.isEmail(value)) {
            return { valid: false, error: `${rule.field} must be a valid email` };
          }
          
          if (rule.sanitize) {
            sanitizedValue = validator.normalizeEmail(value) || value;
          }
          break;

        case 'url':
          if (typeof value !== 'string' || !validator.isURL(value)) {
            return { valid: false, error: `${rule.field} must be a valid URL` };
          }
          break;

        case 'uuid':
          if (typeof value !== 'string' || !validator.isUUID(value)) {
            return { valid: false, error: `${rule.field} must be a valid UUID` };
          }
          break;

        case 'date':
          const dateValue = new Date(value);
          if (isNaN(dateValue.getTime())) {
            return { valid: false, error: `${rule.field} must be a valid date` };
          }
          sanitizedValue = dateValue;
          break;

        case 'array':
          if (!Array.isArray(value)) {
            return { valid: false, error: `${rule.field} must be an array` };
          }
          
          if (rule.minLength && value.length < rule.minLength) {
            return { valid: false, error: `${rule.field} must have at least ${rule.minLength} items` };
          }
          
          if (rule.maxLength && value.length > rule.maxLength) {
            return { valid: false, error: `${rule.field} must have at most ${rule.maxLength} items` };
          }
          break;

        case 'object':
          if (typeof value !== 'object' || Array.isArray(value) || value === null) {
            return { valid: false, error: `${rule.field} must be an object` };
          }
          break;
      }

      // Check allowed values
      if (rule.allowedValues && !rule.allowedValues.includes(sanitizedValue)) {
        return { valid: false, error: `${rule.field} must be one of: ${rule.allowedValues.join(', ')}` };
      }

      // Custom validation
      if (rule.customValidator && !rule.customValidator(sanitizedValue)) {
        return { valid: false, error: `${rule.field} failed custom validation` };
      }

      // Custom sanitization
      if (rule.customSanitizer) {
        sanitizedValue = rule.customSanitizer(sanitizedValue);
      }

      return { valid: true, sanitized: sanitizedValue };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return { valid: false, error: `Validation error for ${rule.field}: ${errorMessage}` };
    }
  }

  public validateObject(obj: any, rules: ValidationRule[], allowUnknownFields: boolean = false): { valid: boolean; sanitized?: any; errors?: string[] } {
    const errors: string[] = [];
    const sanitized: any = {};

    // Validate each rule
    for (const rule of rules) {
      const value = obj[rule.field];
      const result = this.validateField(value, rule);
      
      if (!result.valid) {
        errors.push(result.error!);
      } else {
        sanitized[rule.field] = result.sanitized;
      }
    }

    // Handle unknown fields
    if (!allowUnknownFields) {
      const knownFields = rules.map(rule => rule.field);
      const unknownFields = Object.keys(obj).filter(key => !knownFields.includes(key));
      
      if (unknownFields.length > 0) {
        errors.push(`Unknown fields: ${unknownFields.join(', ')}`);
      }
    } else {
      // Include unknown fields in sanitized object
      const knownFields = rules.map(rule => rule.field);
      Object.keys(obj).forEach(key => {
        if (!knownFields.includes(key)) {
          sanitized[key] = obj[key];
        }
      });
    }

    return {
      valid: errors.length === 0,
      sanitized: errors.length === 0 ? sanitized : undefined,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  private sanitizeString(value: string): string {
    // Remove potential XSS vectors
    let sanitized = value;
    
    // Escape HTML entities
    sanitized = validator.escape(sanitized);
    
    // Remove potential SQL injection patterns
    sanitized = sanitized.replace(/['";\\]/g, '');
    
    // Remove potential script tags
    sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    
    // Trim whitespace
    sanitized = sanitized.trim();
    
    return sanitized;
  }
}

// Singleton validator instance
const inputValidator = new InputValidator();

const inputValidationMiddleware = (schema: ValidationSchema, options: ValidationOptions = {}) => {
  const {
    enableValidation = true,
    sanitizeInput = true,
    strictMode = false,
    allowUnknownFields = !strictMode
  } = options;

  return (req: ValidationRequest, res: Response, next: NextFunction) => {
    try {
      // Skip if validation is disabled
      if (!enableValidation) {
        return next();
      }

      const errors: string[] = [];

      // Validate body
      if (schema.body && req.body) {
        const result = inputValidator.validateObject(req.body, schema.body, allowUnknownFields);
        if (!result.valid) {
          errors.push(...(result.errors || []));
        } else if (sanitizeInput && result.sanitized) {
          req.validatedBody = result.sanitized;
          req.body = result.sanitized;
        }
      }

      // Validate query parameters
      if (schema.query && req.query) {
        const result = inputValidator.validateObject(req.query, schema.query, allowUnknownFields);
        if (!result.valid) {
          errors.push(...(result.errors || []));
        } else if (sanitizeInput && result.sanitized) {
          req.validatedQuery = result.sanitized;
          req.query = result.sanitized;
        }
      }

      // Validate URL parameters
      if (schema.params && req.params) {
        const result = inputValidator.validateObject(req.params, schema.params, allowUnknownFields);
        if (!result.valid) {
          errors.push(...(result.errors || []));
        } else if (sanitizeInput && result.sanitized) {
          req.validatedParams = result.sanitized;
          req.params = result.sanitized;
        }
      }

      // Return validation errors
      if (errors.length > 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: SecurityErrorCodes.INVALID_INPUT,
            message: 'Input validation failed',
            details: errors,
            timestamp: Date.now()
          }
        });
      }

      next();
    } catch (error) {
      console.error('Input validation middleware error:', error);
      res.status(500).json({
        success: false,
        error: {
          code: SecurityErrorCodes.INVALID_INPUT,
          message: 'Input validation error',
          timestamp: Date.now()
        }
      });
    }
  };
};

// Common validation schemas
export const commonSchemas = {
  // User registration
  userRegistration: {
    body: [
      { field: 'email', type: 'email' as const, required: true, sanitize: true },
      { field: 'password', type: 'string' as const, required: true, minLength: 8, maxLength: 128 },
      { field: 'firstName', type: 'string' as const, required: true, minLength: 1, maxLength: 50, sanitize: true },
      { field: 'lastName', type: 'string' as const, required: true, minLength: 1, maxLength: 50, sanitize: true },
      { field: 'dateOfBirth', type: 'date' as const, required: true },
      { field: 'gender', type: 'string' as const, required: true, allowedValues: ['male', 'female', 'other'] }
    ]
  },

  // User login
  userLogin: {
    body: [
      { field: 'email', type: 'email' as const, required: true, sanitize: true },
      { field: 'password', type: 'string' as const, required: true, minLength: 1, maxLength: 128 }
    ]
  },

  // Profile update
  profileUpdate: {
    body: [
      { field: 'firstName', type: 'string' as const, required: false, minLength: 1, maxLength: 50, sanitize: true },
      { field: 'lastName', type: 'string' as const, required: false, minLength: 1, maxLength: 50, sanitize: true },
      { field: 'bio', type: 'string' as const, required: false, maxLength: 500, sanitize: true },
      { field: 'interests', type: 'array' as const, required: false, maxLength: 10 }
    ]
  },

  // Message sending
  sendMessage: {
    body: [
      { field: 'recipientId', type: 'uuid' as const, required: true },
      { field: 'content', type: 'string' as const, required: true, minLength: 1, maxLength: 1000, sanitize: true },
      { field: 'type', type: 'string' as const, required: false, allowedValues: ['text', 'image', 'video', 'audio'] }
    ]
  },

  // Pagination
  pagination: {
    query: [
      { field: 'page', type: 'number' as const, required: false, min: 1, max: 1000 },
      { field: 'limit', type: 'number' as const, required: false, min: 1, max: 100 },
      { field: 'sort', type: 'string' as const, required: false, maxLength: 50 },
      { field: 'order', type: 'string' as const, required: false, allowedValues: ['asc', 'desc'] }
    ]
  },

  // ID parameter
  idParam: {
    params: [
      { field: 'id', type: 'uuid' as const, required: true }
    ]
  }
};

// Specialized validation middleware
export const validateUserRegistration = inputValidationMiddleware(commonSchemas.userRegistration, { strictMode: true });
export const validateUserLogin = inputValidationMiddleware(commonSchemas.userLogin, { strictMode: true });
export const validateProfileUpdate = inputValidationMiddleware(commonSchemas.profileUpdate);
export const validateSendMessage = inputValidationMiddleware(commonSchemas.sendMessage, { strictMode: true });
export const validatePagination = inputValidationMiddleware(commonSchemas.pagination);
export const validateIdParam = inputValidationMiddleware(commonSchemas.idParam, { strictMode: true });

export default inputValidationMiddleware;
export { inputValidator };