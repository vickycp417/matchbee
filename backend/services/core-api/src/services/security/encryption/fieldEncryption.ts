/**
 * Field Encryption Service (Stub)
 * Placeholder for field-level encryption
 */

export interface EncryptedField {
  encrypted: string;
  iv: string;
}

export class FieldEncryptionService {
  static encrypt(value: string): EncryptedField {
    return {
      encrypted: value,
      iv: '',
    };
  }

  static decrypt(field: EncryptedField): string {
    return field.encrypted;
  }

  // Instance methods for compatibility
  async encryptField(value: string): Promise<EncryptedField> {
    return FieldEncryptionService.encrypt(value);
  }

  async decryptField(field: EncryptedField): Promise<string> {
    return FieldEncryptionService.decrypt(field);
  }
}

export default FieldEncryptionService;
