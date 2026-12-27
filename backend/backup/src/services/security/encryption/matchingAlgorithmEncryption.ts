import crypto from 'crypto';
import { profileEncryptionService } from './profileEncryptionService';
import { apiEncryptionService } from './apiEncryptionService';

export interface EncryptedMatchingAlgorithm {
  encryptedAlgorithm: string;
  encryptedParameters: string;
  keyId: string;
  nonce: string;
  timestamp: number;
  algorithmVersion: string;
}

export interface MatchingAlgorithmData {
  algorithmType: 'compatibility' | 'preference' | 'behavioral' | 'ai_enhanced';
  parameters: {
    weights: Record<string, number>;
    thresholds: Record<string, number>;
    preferences: any;
    behavioralFactors: any;
    aiModelConfig?: any;
  };
  userContext: {
    userId: string;
    mode: string;
    preferences: any;
    history: any;
  };
  candidateData: {
    profiles: any[];
    scores: Record<string, number>;
    metadata: any;
  };
}

export interface SecureMatchingResult {
  matches: any[];
  scores: Record<string, number>;
  algorithmMetadata: {
    version: string;
    timestamp: number;
    processingTime: number;
  };
  encryptionMetadata: {
    keyId: string;
    encryptedFields: string[];
  };
}

/**
 * Service for encrypting matching algorithm data and results
 * Protects proprietary algorithms and sensitive matching logic
 */
export class MatchingAlgorithmEncryption {
  private algorithmVersion = '2.1.0';
  private sensitiveAlgorithmFields = [
    'weights',
    'thresholds',
    'aiModelConfig',
    'proprietaryLogic',
    'scoringFactors'
  ];

  /**
   * Encrypt matching algorithm data before processing
   */
  async encryptMatchingAlgorithm(algorithmData: MatchingAlgorithmData): Promise<EncryptedMatchingAlgorithm> {
    try {
      const keyId = apiEncryptionService.getActiveKeyId();
      const nonce = crypto.randomBytes(16).toString('hex');
      
      // Encrypt algorithm parameters separately for granular access control
      const encryptedParameters = await this.encryptAlgorithmParameters(
        algorithmData.parameters, 
        keyId, 
        nonce
      );
      
      // Encrypt the complete algorithm data
      const algorithmPayload = {
        algorithmType: algorithmData.algorithmType,
        userContext: await profileEncryptionService.encryptProfileData(algorithmData.userContext),
        candidateData: {
          profiles: await Promise.all(
            algorithmData.candidateData.profiles.map(profile => 
              profileEncryptionService.encryptProfileData(profile)
            )
          ),
          scores: algorithmData.candidateData.scores,
          metadata: algorithmData.candidateData.metadata
        },
        timestamp: Date.now()
      };
      
      const encryptedAlgorithm = await apiEncryptionService.encryptResponse(algorithmPayload, keyId);
      
      return {
        encryptedAlgorithm: encryptedAlgorithm.data,
        encryptedParameters: encryptedParameters,
        keyId,
        nonce,
        timestamp: Date.now(),
        algorithmVersion: this.algorithmVersion
      };
    } catch (error) {
      throw new Error(`Matching algorithm encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt matching algorithm data for processing
   */
  async decryptMatchingAlgorithm(encryptedData: EncryptedMatchingAlgorithm): Promise<MatchingAlgorithmData> {
    try {
      // Decrypt algorithm parameters
      const parameters = await this.decryptAlgorithmParameters(
        encryptedData.encryptedParameters,
        encryptedData.keyId,
        encryptedData.nonce
      );
      
      // Decrypt main algorithm data
      const algorithmPayload = await apiEncryptionService.decryptRequest(
        encryptedData.encryptedAlgorithm,
        encryptedData.keyId,
        encryptedData.nonce
      );
      
      // Decrypt profile data
      const userContext = await profileEncryptionService.decryptProfileData(algorithmPayload.userContext);
      const candidateProfiles = await Promise.all(
        algorithmPayload.candidateData.profiles.map((profile: any) => 
          profileEncryptionService.decryptProfileData(profile)
        )
      );
      
      return {
        algorithmType: algorithmPayload.algorithmType,
        parameters,
        userContext,
        candidateData: {
          profiles: candidateProfiles,
          scores: algorithmPayload.candidateData.scores,
          metadata: algorithmPayload.candidateData.metadata
        }
      };
    } catch (error) {
      throw new Error(`Matching algorithm decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt matching results with score protection
   */
  async encryptMatchingResults(results: SecureMatchingResult): Promise<string> {
    try {
      // Encrypt individual match profiles
      const encryptedMatches = await Promise.all(
        results.matches.map(match => profileEncryptionService.encryptProfileData(match))
      );
      
      // Encrypt scores to protect algorithm insights
      const encryptedScores = await this.encryptScores(results.scores);
      
      const encryptedResults = {
        matches: encryptedMatches,
        scores: encryptedScores,
        algorithmMetadata: results.algorithmMetadata,
        encryptionMetadata: results.encryptionMetadata
      };
      
      const encrypted = await apiEncryptionService.encryptResponse(encryptedResults);
      return encrypted.data;
    } catch (error) {
      throw new Error(`Matching results encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt matching results for client consumption
   */
  async decryptMatchingResults(encryptedResults: string, keyId: string, nonce: string): Promise<SecureMatchingResult> {
    try {
      const decryptedData = await apiEncryptionService.decryptRequest(encryptedResults, keyId, nonce);
      
      // Decrypt match profiles
      const decryptedMatches = await Promise.all(
        decryptedData.matches.map((match: any) => profileEncryptionService.decryptProfileData(match))
      );
      
      // Decrypt scores
      const decryptedScores = await this.decryptScores(decryptedData.scores);
      
      return {
        matches: decryptedMatches,
        scores: decryptedScores,
        algorithmMetadata: decryptedData.algorithmMetadata,
        encryptionMetadata: decryptedData.encryptionMetadata
      };
    } catch (error) {
      throw new Error(`Matching results decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt algorithm parameters with field-level encryption
   */
  private async encryptAlgorithmParameters(
    parameters: any, 
    keyId: string, 
    nonce: string
  ): Promise<string> {
    const encryptedParams: any = { ...parameters };
    
    // Encrypt sensitive algorithm fields
    for (const field of this.sensitiveAlgorithmFields) {
      if (parameters[field]) {
        encryptedParams[field] = await this.encryptSensitiveField(
          parameters[field], 
          field, 
          keyId, 
          nonce
        );
      }
    }
    
    const encrypted = await apiEncryptionService.encryptResponse(encryptedParams, keyId);
    return encrypted.data;
  }

  /**
   * Decrypt algorithm parameters
   */
  private async decryptAlgorithmParameters(
    encryptedParams: string, 
    keyId: string, 
    nonce: string
  ): Promise<any> {
    const decryptedParams = await apiEncryptionService.decryptRequest(encryptedParams, keyId, nonce);
    
    // Decrypt sensitive algorithm fields
    for (const field of this.sensitiveAlgorithmFields) {
      if (decryptedParams[field] && this.isEncryptedField(decryptedParams[field])) {
        decryptedParams[field] = await this.decryptSensitiveField(decryptedParams[field]);
      }
    }
    
    return decryptedParams;
  }

  /**
   * Encrypt sensitive algorithm field
   */
  private async encryptSensitiveField(data: any, fieldName: string, keyId: string, nonce: string): Promise<any> {
    const algorithm = 'aes-256-gcm';
    const key = this.deriveFieldKey(keyId, fieldName);
    const fieldNonce = crypto.randomBytes(12);
    
    const cipher = crypto.createCipher(algorithm, key);
    cipher.setAAD(Buffer.from(`${fieldName}:${keyId}:${nonce}`));
    
    let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encryptedData: encrypted,
      nonce: fieldNonce.toString('hex'),
      authTag: authTag.toString('hex'),
      field: fieldName
    };
  }

  /**
   * Decrypt sensitive algorithm field
   */
  private async decryptSensitiveField(encryptedField: any): Promise<any> {
    const algorithm = 'aes-256-gcm';
    const key = this.deriveFieldKey(encryptedField.keyId || 'default', encryptedField.field);
    
    const decipher = crypto.createDecipher(algorithm, key);
    decipher.setAAD(Buffer.from(`${encryptedField.field}:${encryptedField.keyId}:${encryptedField.nonce}`));
    decipher.setAuthTag(Buffer.from(encryptedField.authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedField.encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted);
  }

  /**
   * Encrypt matching scores to protect algorithm insights
   */
  private async encryptScores(scores: Record<string, number>): Promise<string> {
    const keyId = apiEncryptionService.getActiveKeyId();
    const encrypted = await apiEncryptionService.encryptResponse(scores, keyId);
    return encrypted.data;
  }

  /**
   * Decrypt matching scores
   */
  private async decryptScores(encryptedScores: string): Promise<Record<string, number>> {
    const keyId = apiEncryptionService.getActiveKeyId();
    return await apiEncryptionService.decryptRequest(encryptedScores, keyId, '');
  }

  /**
   * Derive field-specific encryption key
   */
  private deriveFieldKey(keyId: string, fieldName: string): Buffer {
    const salt = Buffer.from(`matching_algorithm_${fieldName}`, 'utf8');
    const info = Buffer.from(`field:${fieldName}:${this.algorithmVersion}`, 'utf8');
    
    // Use PBKDF2 for key derivation
    return crypto.pbkdf2Sync(keyId, salt, 100000, 32, 'sha256');
  }

  /**
   * Check if field is encrypted
   */
  private isEncryptedField(field: any): boolean {
    return field && 
           typeof field === 'object' && 
           field.encryptedData && 
           field.nonce && 
           field.authTag;
  }

  /**
   * Sanitize algorithm data for logging
   */
  sanitizeAlgorithmData(algorithmData: any): any {
    const sanitized = { ...algorithmData };
    
    // Remove sensitive algorithm details
    this.sensitiveAlgorithmFields.forEach(field => {
      if (sanitized[field]) {
        sanitized[field] = '[ALGORITHM_DATA_ENCRYPTED]';
      }
    });
    
    // Sanitize profile data
    if (sanitized.userContext) {
      sanitized.userContext = profileEncryptionService.sanitizeForLogging(sanitized.userContext);
    }
    
    if (sanitized.candidateData && sanitized.candidateData.profiles) {
      sanitized.candidateData.profiles = sanitized.candidateData.profiles.map((profile: any) =>
        profileEncryptionService.sanitizeForLogging(profile)
      );
    }
    
    return sanitized;
  }

  /**
   * Validate algorithm encryption integrity
   */
  async validateAlgorithmIntegrity(encryptedData: EncryptedMatchingAlgorithm): Promise<boolean> {
    try {
      // Validate required fields
      if (!encryptedData.encryptedAlgorithm || !encryptedData.encryptedParameters || 
          !encryptedData.keyId || !encryptedData.nonce) {
        return false;
      }
      
      // Validate key exists
      if (!apiEncryptionService.isValidKey(encryptedData.keyId)) {
        return false;
      }
      
      // Validate algorithm version
      if (encryptedData.algorithmVersion !== this.algorithmVersion) {
        console.warn(`Algorithm version mismatch: ${encryptedData.algorithmVersion} vs ${this.algorithmVersion}`);
      }
      
      return true;
    } catch (error) {
      console.error('Algorithm integrity validation failed:', error);
      return false;
    }
  }

  /**
   * Get encryption statistics
   */
  getEncryptionStats(): {
    algorithmVersion: string;
    sensitiveFieldsCount: number;
    encryptionEnabled: boolean;
  } {
    return {
      algorithmVersion: this.algorithmVersion,
      sensitiveFieldsCount: this.sensitiveAlgorithmFields.length,
      encryptionEnabled: true
    };
  }
}

// Singleton instance
export const matchingAlgorithmEncryption = new MatchingAlgorithmEncryption();