import 'reflect-metadata';
import { PIIFieldType, PIIEncryptionOptions } from '../../../utils/piiEncryption';

/**
 * Metadata keys for encryption decorators
 */
export const ENCRYPTION_METADATA_KEY = Symbol('encryption');
export const PII_METADATA_KEY = Symbol('pii');

/**
 * Encryption configuration for a field
 */
export interface FieldEncryptionConfig {
  encrypted: boolean;
  piiType?: PIIFieldType;
  options?: PIIEncryptionOptions;
}

/**
 * Decorator to mark a field for encryption
 */
export function Encrypted(options: PIIEncryptionOptions = {}) {
  return function (target: any, propertyKey: string) {
    const existingMetadata = Reflect.getMetadata(ENCRYPTION_METADATA_KEY, target) || {};
    existingMetadata[propertyKey] = {
      encrypted: true,
      options
    };
    Reflect.defineMetadata(ENCRYPTION_METADATA_KEY, existingMetadata, target);
  };
}

/**
 * Decorator to mark a field as PII with specific type
 */
export function PII(type: PIIFieldType, options: PIIEncryptionOptions = {}) {
  return function (target: any, propertyKey: string) {
    const existingMetadata = Reflect.getMetadata(ENCRYPTION_METADATA_KEY, target) || {};
    existingMetadata[propertyKey] = {
      encrypted: true,
      piiType: type,
      options: {
        ...options,
        // PII fields are encrypted by default
      }
    };
    Reflect.defineMetadata(ENCRYPTION_METADATA_KEY, existingMetadata, target);
  };
}

/**
 * Decorator to mark a field as searchable (uses deterministic encryption)
 */
export function Searchable(type: PIIFieldType, options: Omit<PIIEncryptionOptions, 'searchable'> = {}) {
  return function (target: any, propertyKey: string) {
    const existingMetadata = Reflect.getMetadata(ENCRYPTION_METADATA_KEY, target) || {};
    existingMetadata[propertyKey] = {
      encrypted: true,
      piiType: type,
      options: {
        ...options,
        searchable: true
      }
    };
    Reflect.defineMetadata(ENCRYPTION_METADATA_KEY, existingMetadata, target);
  };
}

/**
 * Decorator to preserve format after decryption
 */
export function PreserveFormat(type: PIIFieldType, options: Omit<PIIEncryptionOptions, 'preserveFormat'> = {}) {
  return function (target: any, propertyKey: string) {
    const existingMetadata = Reflect.getMetadata(ENCRYPTION_METADATA_KEY, target) || {};
    existingMetadata[propertyKey] = {
      encrypted: true,
      piiType: type,
      options: {
        ...options,
        preserveFormat: true
      }
    };
    Reflect.defineMetadata(ENCRYPTION_METADATA_KEY, existingMetadata, target);
  };
}

/**
 * Get encryption metadata for a class
 */
export function getEncryptionMetadata(target: any): Record<string, FieldEncryptionConfig> {
  return Reflect.getMetadata(ENCRYPTION_METADATA_KEY, target) || {};
}

/**
 * Check if a field is marked for encryption
 */
export function isFieldEncrypted(target: any, propertyKey: string): boolean {
  const metadata = getEncryptionMetadata(target);
  return metadata[propertyKey]?.encrypted || false;
}

/**
 * Get PII type for a field
 */
export function getFieldPIIType(target: any, propertyKey: string): PIIFieldType | undefined {
  const metadata = getEncryptionMetadata(target);
  return metadata[propertyKey]?.piiType;
}

/**
 * Get encryption options for a field
 */
export function getFieldEncryptionOptions(target: any, propertyKey: string): PIIEncryptionOptions | undefined {
  const metadata = getEncryptionMetadata(target);
  return metadata[propertyKey]?.options;
}

/**
 * Utility to get all encrypted fields from a class
 */
export function getEncryptedFields(target: any): string[] {
  const metadata = getEncryptionMetadata(target);
  return Object.keys(metadata).filter(key => metadata[key].encrypted);
}

/**
 * Utility to get all PII fields from a class
 */
export function getPIIFields(target: any): Record<string, { type: PIIFieldType; options?: PIIEncryptionOptions }> {
  const metadata = getEncryptionMetadata(target);
  const piiFields: Record<string, { type: PIIFieldType; options?: PIIEncryptionOptions }> = {};
  
  for (const [fieldName, config] of Object.entries(metadata)) {
    if (config.piiType) {
      piiFields[fieldName] = {
        type: config.piiType,
        options: config.options
      };
    }
  }
  
  return piiFields;
}

/**
 * Utility to get searchable fields from a class
 */
export function getSearchableFields(target: any): string[] {
  const metadata = getEncryptionMetadata(target);
  return Object.keys(metadata).filter(key => 
    metadata[key].encrypted && metadata[key].options?.searchable
  );
}

export default {
  Encrypted,
  PII,
  Searchable,
  PreserveFormat,
  getEncryptionMetadata,
  isFieldEncrypted,
  getFieldPIIType,
  getFieldEncryptionOptions,
  getEncryptedFields,
  getPIIFields,
  getSearchableFields
};