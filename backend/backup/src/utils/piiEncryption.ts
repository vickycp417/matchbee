import crypto from 'crypto';
import { FieldEncryptionService, EncryptedField } from '../services/security/encryption/fieldEncryption';

/**
 * PII (Personally Identifiable Information) encryption utilities
 * Provides specialized encryption for different types of sensitive data
 */

export interface PIIEncryptionOptions {
  keyId?: string;
  preserveFormat?: boolean; // For fields that need to maintain format (e.g., phone numbers)
  searchable?: boolean; // For fields that need to be searchable (uses deterministic encryption)
}

export interface EncryptedPIIField extends EncryptedField {
  type: PIIFieldType;
  preserveFormat: boolean;
  searchable: boolean;
}

export enum PIIFieldType {
  EMAIL = 'email',
  PHONE = 'phone',
  NAME = 'name',
  ADDRESS = 'address',
  DATE_OF_BIRTH = 'date_of_birth',
  SOCIAL_SECURITY = 'social_security',
  CREDIT_CARD = 'credit_card',
  BIOMETRIC = 'biometric',
  LOCATION = 'location',
  PERSONAL_MESSAGE = 'personal_message',
  PROFILE_DATA = 'profile_data',
  FINANCIAL_DATA = 'financial_data'
}

/**
 * Specialized PII encryption service with format preservation and searchability options
 */
export class PIIEncryptionService {
  private fieldEncryption: FieldEncryptionService;
  private readonly deterministicKey: Buffer;

  constructor() {
    this.fieldEncryption = new FieldEncryptionService();
    // Initialize deterministic key for searchable encryption
    this.deterministicKey = this.initializeDeterministicKey();
  }

  /**
   * Encrypt PII data with specialized handling based on data type
   */
  async encryptPII(
    value: any, 
    type: PIIFieldType, 
    options: PIIEncryptionOptions = {}
  ): Promise<EncryptedPIIField> {
    if (value === null || value === undefined) {
      throw new Error('Cannot encrypt null or undefined PII value');
    }

    let processedValue = value;

    // Pre-process based on PII type
    switch (type) {
      case PIIFieldType.EMAIL:
        processedValue = this.normalizeEmail(value);
        break;
      case PIIFieldType.PHONE:
        processedValue = this.normalizePhone(value);
        break;
      case PIIFieldType.NAME:
        processedValue = this.normalizeName(value);
        break;
      case PIIFieldType.DATE_OF_BIRTH:
        processedValue = this.normalizeDateOfBirth(value);
        break;
      case PIIFieldType.LOCATION:
        processedValue = this.normalizeLocation(value);
        break;
    }

    // Use deterministic encryption for searchable fields
    let encryptedField: EncryptedField;
    if (options.searchable) {
      encryptedField = await this.encryptDeterministic(processedValue, type);
    } else {
      encryptedField = await this.fieldEncryption.encryptField(processedValue, options);
    }

    return {
      ...encryptedField,
      type,
      preserveFormat: options.preserveFormat || false,
      searchable: options.searchable || false
    };
  }

  /**
   * Decrypt PII data with post-processing based on data type
   */
  async decryptPII(encryptedPII: EncryptedPIIField): Promise<any> {
    if (!encryptedPII || !encryptedPII.data) {
      throw new Error('Invalid encrypted PII data');
    }

    let decryptedValue: any;

    // Use appropriate decryption method
    if (encryptedPII.searchable) {
      decryptedValue = await this.decryptDeterministic(encryptedPII);
    } else {
      decryptedValue = await this.fieldEncryption.decryptField(encryptedPII);
    }

    // Post-process based on PII type and options
    if (encryptedPII.preserveFormat) {
      switch (encryptedPII.type) {
        case PIIFieldType.PHONE:
          return this.formatPhone(decryptedValue);
        case PIIFieldType.DATE_OF_BIRTH:
          return this.formatDateOfBirth(decryptedValue);
        default:
          return decryptedValue;
      }
    }

    return decryptedValue;
  }

  /**
   * Create searchable hash for PII data (for indexing without exposing data)
   */
  createSearchableHash(value: any, type: PIIFieldType): string {
    const normalized = this.normalizeForSearch(value, type);
    const hmac = crypto.createHmac('sha256', this.deterministicKey);
    hmac.update(normalized);
    return hmac.digest('hex');
  }

  /**
   * Encrypt multiple PII fields in an object
   */
  async encryptPIIFields(
    data: Record<string, any>, 
    fieldConfig: Record<string, { type: PIIFieldType; options?: PIIEncryptionOptions }>
  ): Promise<Record<string, any>> {
    const result = { ...data };

    for (const [fieldName, config] of Object.entries(fieldConfig)) {
      if (data[fieldName] !== undefined && data[fieldName] !== null) {
        result[`${fieldName}_encrypted`] = await this.encryptPII(
          data[fieldName], 
          config.type, 
          config.options
        );
        
        // Create searchable hash if needed
        if (config.options?.searchable) {
          result[`${fieldName}_hash`] = this.createSearchableHash(data[fieldName], config.type);
        }
        
        delete result[fieldName]; // Remove plaintext field
      }
    }

    return result;
  }

  /**
   * Decrypt multiple PII fields in an object
   */
  async decryptPIIFields(
    data: Record<string, any>, 
    fieldsToDecrypt: string[]
  ): Promise<Record<string, any>> {
    const result = { ...data };

    for (const fieldName of fieldsToDecrypt) {
      const encryptedField = data[`${fieldName}_encrypted`];
      if (encryptedField && this.isEncryptedPIIField(encryptedField)) {
        result[fieldName] = await this.decryptPII(encryptedField);
        delete result[`${fieldName}_encrypted`]; // Remove encrypted field
        delete result[`${fieldName}_hash`]; // Remove hash field
      }
    }

    return result;
  }

  /**
   * Validate PII data before encryption
   */
  validatePII(value: any, type: PIIFieldType): boolean {
    switch (type) {
      case PIIFieldType.EMAIL:
        return this.isValidEmail(value);
      case PIIFieldType.PHONE:
        return this.isValidPhone(value);
      case PIIFieldType.DATE_OF_BIRTH:
        return this.isValidDateOfBirth(value);
      default:
        return true; // Basic validation for other types
    }
  }

  /**
   * Mask PII data for logging/display purposes
   */
  maskPII(value: any, type: PIIFieldType): string {
    if (!value) return '';

    switch (type) {
      case PIIFieldType.EMAIL:
        return this.maskEmail(value);
      case PIIFieldType.PHONE:
        return this.maskPhone(value);
      case PIIFieldType.NAME:
        return this.maskName(value);
      case PIIFieldType.CREDIT_CARD:
        return this.maskCreditCard(value);
      default:
        return '***MASKED***';
    }
  }

  // Private helper methods

  private initializeDeterministicKey(): Buffer {
    const deterministicKeyEnv = process.env.DETERMINISTIC_ENCRYPTION_KEY;
    
    if (deterministicKeyEnv) {
      return Buffer.from(deterministicKeyEnv, 'base64');
    } else {
      // Generate new deterministic key (should be stored securely in production)
      const key = crypto.randomBytes(32);
      console.warn('Generated new deterministic key. Store this securely:', key.toString('base64'));
      return key;
    }
  }

  private async encryptDeterministic(value: any, type: PIIFieldType): Promise<EncryptedField> {
    const normalized = this.normalizeForSearch(value, type);
    const iv = crypto.createHash('sha256').update(normalized + type).digest().subarray(0, 12);
    
    const cipher = (crypto as any).createCipherGCM('aes-256-gcm', this.deterministicKey, iv);
    
    let encrypted = cipher.update(normalized, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const tag = cipher.getAuthTag();
    
    return {
      data: encrypted,
      keyId: 'deterministic',
      iv: iv.toString('hex'),
      tag: tag.toString('hex')
    };
  }

  private async decryptDeterministic(encryptedField: EncryptedField): Promise<any> {
    const iv = Buffer.from(encryptedField.iv, 'hex');
    const tag = Buffer.from(encryptedField.tag, 'hex');
    
    const decipher = (crypto as any).createDecipherGCM('aes-256-gcm', this.deterministicKey, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encryptedField.data, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  private normalizeEmail(email: string): string {
    return email.toLowerCase().trim();
  }

  private normalizePhone(phone: string): string {
    return phone.replace(/\D/g, ''); // Remove all non-digits
  }

  private normalizeName(name: string): string {
    return name.trim().toLowerCase();
  }

  private normalizeDateOfBirth(dob: any): string {
    if (dob instanceof Date) {
      return dob.toISOString().split('T')[0];
    }
    return String(dob);
  }

  private normalizeLocation(location: any): string {
    if (typeof location === 'object' && location.coordinates) {
      return `${location.coordinates[0]},${location.coordinates[1]}`;
    }
    return JSON.stringify(location);
  }

  private normalizeForSearch(value: any, type: PIIFieldType): string {
    switch (type) {
      case PIIFieldType.EMAIL:
        return this.normalizeEmail(value);
      case PIIFieldType.PHONE:
        return this.normalizePhone(value);
      case PIIFieldType.NAME:
        return this.normalizeName(value);
      default:
        return String(value).toLowerCase().trim();
    }
  }

  private formatPhone(phone: string): string {
    // Format as (XXX) XXX-XXXX for US numbers
    if (phone.length === 10) {
      return `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}`;
    }
    return phone;
  }

  private formatDateOfBirth(dob: string): Date {
    return new Date(dob);
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private isValidPhone(phone: string): boolean {
    const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/;
    return phoneRegex.test(phone);
  }

  private isValidDateOfBirth(dob: any): boolean {
    const date = new Date(dob);
    return date instanceof Date && !isNaN(date.getTime());
  }

  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    const maskedLocal = local.length > 2 ? 
      local[0] + '*'.repeat(local.length - 2) + local[local.length - 1] : 
      '*'.repeat(local.length);
    return `${maskedLocal}@${domain}`;
  }

  private maskPhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.length >= 10) {
      return `***-***-${digits.slice(-4)}`;
    }
    return '***-***-****';
  }

  private maskName(name: string): string {
    const parts = name.split(' ');
    return parts.map(part => 
      part.length > 1 ? part[0] + '*'.repeat(part.length - 1) : '*'
    ).join(' ');
  }

  private maskCreditCard(cc: string): string {
    const digits = cc.replace(/\D/g, '');
    if (digits.length >= 4) {
      return `****-****-****-${digits.slice(-4)}`;
    }
    return '****-****-****-****';
  }

  private isEncryptedPIIField(field: any): field is EncryptedPIIField {
    return field && 
           typeof field === 'object' && 
           'data' in field && 
           'keyId' in field && 
           'iv' in field && 
           'tag' in field && 
           'type' in field;
  }
}

/**
 * Decorator for automatic PII encryption on model fields
 */
export function EncryptPII(type: PIIFieldType, options: PIIEncryptionOptions = {}) {
  return function (target: any, propertyKey: string) {
    // Store encryption metadata
    if (!target._piiFields) {
      target._piiFields = {};
    }
    target._piiFields[propertyKey] = { type, options };
  };
}

/**
 * Utility function to get PII field configuration from a model
 */
export function getPIIFieldConfig(target: any): Record<string, { type: PIIFieldType; options?: PIIEncryptionOptions }> {
  return target._piiFields || {};
}

export default PIIEncryptionService;