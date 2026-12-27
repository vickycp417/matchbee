import crypto from 'crypto';
import { apiEncryptionService } from './apiEncryptionService';

export interface EncryptedProfileData {
  encryptedData: string;
  keyId: string;
  nonce: string;
  authTag: string;
  timestamp: number;
}

export interface ProfileEncryptionConfig {
  algorithm: string;
  keySize: number;
  sensitiveFields: string[];
  matchingDataFields: string[];
}

/**
 * Service for encrypting sensitive profile data and matching algorithm data
 * Implements field-level encryption for PII and matching preferences
 */
export class ProfileEncryptionService {
  private config: ProfileEncryptionConfig;

  constructor(config?: Partial<ProfileEncryptionConfig>) {
    this.config = {
      algorithm: 'aes-256-gcm',
      keySize: 32,
      sensitiveFields: [
        'email',
        'phone',
        'fullName',
        'dateOfBirth',
        'location',
        'address',
        'socialSecurityNumber',
        'creditCardInfo',
        'bankDetails'
      ],
      matchingDataFields: [
        'preferences',
        'interests',
        'personalityTraits',
        'relationshipGoals',
        'dealBreakers',
        'sexualPreferences',
        'lifestyle',
        'values',
        'matchingCriteria'
      ],
      ...config
    };
  }

  /**
   * Encrypt sensitive profile fields
   */
  async encryptProfileData(profileData: any): Promise<any> {
    if (!profileData || typeof profileData !== 'object') {
      return profileData;
    }

    const encryptedProfile = { ...profileData };

    // Encrypt sensitive fields
    for (const field of this.config.sensitiveFields) {
      if (profileData[field] !== undefined && profileData[field] !== null) {
        encryptedProfile[field] = await this.encryptField(profileData[field], field);
      }
    }

    // Encrypt matching data fields
    for (const field of this.config.matchingDataFields) {
      if (profileData[field] !== undefined && profileData[field] !== null) {
        encryptedProfile[field] = await this.encryptField(profileData[field], field);
      }
    }

    return encryptedProfile;
  }

  /**
   * Decrypt sensitive profile fields
   */
  async decryptProfileData(encryptedProfileData: any): Promise<any> {
    if (!encryptedProfileData || typeof encryptedProfileData !== 'object') {
      return encryptedProfileData;
    }

    const decryptedProfile = { ...encryptedProfileData };

    // Decrypt sensitive fields
    for (const field of this.config.sensitiveFields) {
      if (encryptedProfileData[field] && this.isEncryptedField(encryptedProfileData[field])) {
        decryptedProfile[field] = await this.decryptField(encryptedProfileData[field]);
      }
    }

    // Decrypt matching data fields
    for (const field of this.config.matchingDataFields) {
      if (encryptedProfileData[field] && this.isEncryptedField(encryptedProfileData[field])) {
        decryptedProfile[field] = await this.decryptField(encryptedProfileData[field]);
      }
    }

    return decryptedProfile;
  }

  /**
   * Encrypt matching algorithm data for secure processing
   */
  async encryptMatchingData(matchingData: {
    userPreferences: any;
    candidateProfiles: any[];
    algorithmParameters: any;
  }): Promise<EncryptedProfileData> {
    const dataToEncrypt = {
      userPreferences: await this.encryptField(matchingData.userPreferences, 'userPreferences'),
      candidateProfiles: await Promise.all(
        matchingData.candidateProfiles.map(profile => this.encryptProfileData(profile))
      ),
      algorithmParameters: await this.encryptField(matchingData.algorithmParameters, 'algorithmParameters'),
      timestamp: Date.now()
    };

    return await this.encryptCompleteData(dataToEncrypt);
  }

  /**
   * Decrypt matching algorithm data for processing
   */
  async decryptMatchingData(encryptedData: EncryptedProfileData): Promise<{
    userPreferences: any;
    candidateProfiles: any[];
    algorithmParameters: any;
  }> {
    const decryptedData = await this.decryptCompleteData(encryptedData);

    return {
      userPreferences: await this.decryptField(decryptedData.userPreferences),
      candidateProfiles: await Promise.all(
        decryptedData.candidateProfiles.map((profile: any) => this.decryptProfileData(profile))
      ),
      algorithmParameters: await this.decryptField(decryptedData.algorithmParameters)
    };
  }

  /**
   * Encrypt a single field with field-specific context
   */
  private async encryptField(data: any, fieldName: string): Promise<EncryptedProfileData> {
    try {
      const keyId = apiEncryptionService.getActiveKeyId();
      const jsonData = JSON.stringify(data);
      const nonce = crypto.randomBytes(12); // 96-bit nonce for GCM
      
      // Create field-specific additional authenticated data
      const aad = Buffer.from(`${fieldName}:${keyId}`);
      
      const cipher = crypto.createCipher(this.config.algorithm, this.getFieldKey(keyId, fieldName)) as crypto.CipherGCM;
      cipher.setAAD(aad);
      
      let encrypted = cipher.update(jsonData, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const authTag = cipher.getAuthTag();
      
      return {
        encryptedData: encrypted,
        keyId,
        nonce: nonce.toString('hex'),
        authTag: authTag.toString('hex'),
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Field encryption failed for ${fieldName}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt a single field
   */
  private async decryptField(encryptedField: EncryptedProfileData): Promise<any> {
    try {
      const { encryptedData, keyId, nonce, authTag } = encryptedField;
      
      const fieldKey = this.getFieldKey(keyId, 'unknown'); // Field name not stored for security
      const aad = Buffer.from(`unknown:${keyId}`);
      
      const decipher = crypto.createDecipher(this.config.algorithm, fieldKey) as crypto.DecipherGCM;
      decipher.setAAD(aad);
      decipher.setAuthTag(Buffer.from(authTag, 'hex'));
      
      let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return JSON.parse(decrypted);
    } catch (error) {
      throw new Error(`Field decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt complete data structure
   */
  private async encryptCompleteData(data: any): Promise<EncryptedProfileData> {
    const encrypted = await apiEncryptionService.encryptResponse(data);
    return {
      encryptedData: encrypted.data,
      keyId: encrypted.keyId,
      nonce: encrypted.nonce,
      authTag: encrypted.signature, // Using signature as authTag
      timestamp: encrypted.timestamp
    };
  }

  /**
   * Decrypt complete data structure
   */
  private async decryptCompleteData(encryptedData: EncryptedProfileData): Promise<any> {
    return await apiEncryptionService.decryptRequest(
      encryptedData.encryptedData,
      encryptedData.keyId,
      encryptedData.nonce
    );
  }

  /**
   * Generate field-specific encryption key
   */
  private getFieldKey(keyId: string, fieldName: string): Buffer {
    // Use HKDF to derive field-specific keys from master key
    const masterKey = this.getMasterKey(keyId);
    const salt = Buffer.from(`profile_encryption_${fieldName}`, 'utf8');
    const info = Buffer.from(`field:${fieldName}`, 'utf8');
    
    return Buffer.from(crypto.hkdfSync('sha256', masterKey, salt, info, this.config.keySize));
  }

  /**
   * Get master key for field derivation
   */
  private getMasterKey(keyId: string): Buffer {
    // In production, this should retrieve the actual key from secure storage
    // For now, we'll use a derived key from the API encryption service
    return crypto.pbkdf2Sync(keyId, 'profile_salt', 100000, this.config.keySize, 'sha256');
  }

  /**
   * Check if a field is encrypted
   */
  private isEncryptedField(field: any): boolean {
    return field && 
           typeof field === 'object' && 
           field.encryptedData && 
           field.keyId && 
           field.nonce && 
           field.authTag;
  }

  /**
   * Sanitize profile data for logging (remove sensitive fields)
   */
  sanitizeForLogging(profileData: any): any {
    if (!profileData || typeof profileData !== 'object') {
      return profileData;
    }

    const sanitized = { ...profileData };

    // Remove or mask sensitive fields
    this.config.sensitiveFields.forEach(field => {
      if (sanitized[field]) {
        if (typeof sanitized[field] === 'string') {
          sanitized[field] = '[ENCRYPTED]';
        } else {
          sanitized[field] = '[ENCRYPTED_OBJECT]';
        }
      }
    });

    // Partially mask matching data fields
    this.config.matchingDataFields.forEach(field => {
      if (sanitized[field]) {
        sanitized[field] = '[MATCHING_DATA]';
      }
    });

    return sanitized;
  }

  /**
   * Validate encrypted profile data integrity
   */
  async validateProfileIntegrity(encryptedProfile: any): Promise<boolean> {
    try {
      // Check if all encrypted fields have required properties
      for (const field of [...this.config.sensitiveFields, ...this.config.matchingDataFields]) {
        if (encryptedProfile[field] && this.isEncryptedField(encryptedProfile[field])) {
          const encryptedField = encryptedProfile[field];
          
          // Validate required properties
          if (!encryptedField.encryptedData || !encryptedField.keyId || 
              !encryptedField.nonce || !encryptedField.authTag) {
            return false;
          }
          
          // Validate key exists
          if (!apiEncryptionService.isValidKey(encryptedField.keyId)) {
            return false;
          }
        }
      }
      
      return true;
    } catch (error) {
      console.error('Profile integrity validation failed:', error);
      return false;
    }
  }

  /**
   * Get encryption statistics for monitoring
   */
  getEncryptionStats(): {
    sensitiveFieldsCount: number;
    matchingDataFieldsCount: number;
    algorithm: string;
    keySize: number;
  } {
    return {
      sensitiveFieldsCount: this.config.sensitiveFields.length,
      matchingDataFieldsCount: this.config.matchingDataFields.length,
      algorithm: this.config.algorithm,
      keySize: this.config.keySize
    };
  }
}

// Singleton instance
export const profileEncryptionService = new ProfileEncryptionService();