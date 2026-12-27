import crypto from 'crypto';

/**
 * Core encryption utilities using AES-256-GCM
 * Provides low-level encryption functions for the application
 */
export class EncryptionUtils {
  private static readonly algorithm = 'aes-256-gcm';
  private static readonly ivLength = 16; // 128 bits
  private static readonly tagLength = 16; // 128 bits
  private static readonly keyLength = 32; // 256 bits

  /**
   * Generate a cryptographically secure random key
   */
  static generateKey(): Buffer {
    return crypto.randomBytes(this.keyLength);
  }

  /**
   * Generate a cryptographically secure random IV
   */
  static generateIV(): Buffer {
    return crypto.randomBytes(this.ivLength);
  }

  /**
   * Encrypt data using AES-256-GCM
   */
  static encrypt(plaintext: string | Buffer, key: Buffer, additionalData?: Buffer): {
    ciphertext: Buffer;
    iv: Buffer;
    tag: Buffer;
  } {
    if (!key || key.length !== this.keyLength) {
      throw new Error('Invalid key: must be 32 bytes for AES-256');
    }

    const iv = this.generateIV();
    const cipher = crypto.createCipher(this.algorithm, key);
    
    // Set additional authenticated data if provided
    if (additionalData) {
      cipher.setAAD(additionalData);
    }
    
    const plaintextBuffer = Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(plaintext, 'utf8');
    
    let ciphertext = cipher.update(plaintextBuffer);
    ciphertext = Buffer.concat([ciphertext, cipher.final()]);
    
    const tag = cipher.getAuthTag();
    
    return {
      ciphertext,
      iv,
      tag
    };
  }

  /**
   * Decrypt data using AES-256-GCM
   */
  static decrypt(ciphertext: Buffer, key: Buffer, iv: Buffer, tag: Buffer, additionalData?: Buffer): Buffer {
    if (!key || key.length !== this.keyLength) {
      throw new Error('Invalid key: must be 32 bytes for AES-256');
    }

    const decipher = crypto.createDecipher(this.algorithm, key);
    
    // Set additional authenticated data if provided
    if (additionalData) {
      decipher.setAAD(additionalData);
    }
    
    decipher.setAuthTag(tag);
    
    let plaintext = decipher.update(ciphertext);
    plaintext = Buffer.concat([plaintext, decipher.final()]);
    
    return plaintext;
  }

  /**
   * Encrypt and encode to base64 string
   */
  static encryptToString(plaintext: string, key: Buffer, additionalData?: Buffer): string {
    const encrypted = this.encrypt(plaintext, key, additionalData);
    
    // Combine IV, tag, and ciphertext
    const combined = Buffer.concat([encrypted.iv, encrypted.tag, encrypted.ciphertext]);
    
    return combined.toString('base64');
  }

  /**
   * Decrypt from base64 string
   */
  static decryptFromString(encryptedString: string, key: Buffer, additionalData?: Buffer): string {
    const combined = Buffer.from(encryptedString, 'base64');
    
    if (combined.length < this.ivLength + this.tagLength) {
      throw new Error('Invalid encrypted data: too short');
    }
    
    const iv = combined.subarray(0, this.ivLength);
    const tag = combined.subarray(this.ivLength, this.ivLength + this.tagLength);
    const ciphertext = combined.subarray(this.ivLength + this.tagLength);
    
    const plaintext = this.decrypt(ciphertext, key, iv, tag, additionalData);
    
    return plaintext.toString('utf8');
  }

  /**
   * Hash data using SHA-256
   */
  static hash(data: string | Buffer): string {
    const hash = crypto.createHash('sha256');
    hash.update(data);
    return hash.digest('hex');
  }

  /**
   * Generate HMAC for data integrity
   */
  static generateHMAC(data: string | Buffer, key: Buffer): string {
    const hmac = crypto.createHmac('sha256', key);
    hmac.update(data);
    return hmac.digest('hex');
  }

  /**
   * Verify HMAC
   */
  static verifyHMAC(data: string | Buffer, key: Buffer, expectedHMAC: string): boolean {
    const actualHMAC = this.generateHMAC(data, key);
    return crypto.timingSafeEqual(Buffer.from(actualHMAC, 'hex'), Buffer.from(expectedHMAC, 'hex'));
  }

  /**
   * Derive key from password using PBKDF2
   */
  static deriveKey(password: string, salt: Buffer, iterations: number = 100000): Buffer {
    return crypto.pbkdf2Sync(password, salt, iterations, this.keyLength, 'sha256');
  }

  /**
   * Generate cryptographically secure random salt
   */
  static generateSalt(length: number = 32): Buffer {
    return crypto.randomBytes(length);
  }

  /**
   * Secure comparison of two buffers (timing-safe)
   */
  static secureCompare(a: Buffer, b: Buffer): boolean {
    if (a.length !== b.length) {
      return false;
    }
    return crypto.timingSafeEqual(a, b);
  }

  /**
   * Generate cryptographically secure random string
   */
  static generateRandomString(length: number = 32): string {
    return crypto.randomBytes(Math.ceil(length / 2)).toString('hex').slice(0, length);
  }

  /**
   * Encrypt JSON object
   */
  static encryptJSON(obj: any, key: Buffer, additionalData?: Buffer): string {
    const jsonString = JSON.stringify(obj);
    return this.encryptToString(jsonString, key, additionalData);
  }

  /**
   * Decrypt JSON object
   */
  static decryptJSON(encryptedString: string, key: Buffer, additionalData?: Buffer): any {
    const jsonString = this.decryptFromString(encryptedString, key, additionalData);
    return JSON.parse(jsonString);
  }

  /**
   * Encrypt file buffer
   */
  static encryptFile(fileBuffer: Buffer, key: Buffer): {
    encryptedData: Buffer;
    iv: Buffer;
    tag: Buffer;
    hash: string;
  } {
    const encrypted = this.encrypt(fileBuffer, key);
    const hash = this.hash(fileBuffer);
    
    return {
      encryptedData: encrypted.ciphertext,
      iv: encrypted.iv,
      tag: encrypted.tag,
      hash
    };
  }

  /**
   * Decrypt file buffer
   */
  static decryptFile(encryptedData: Buffer, key: Buffer, iv: Buffer, tag: Buffer): Buffer {
    return this.decrypt(encryptedData, key, iv, tag);
  }

  /**
   * Validate encryption parameters
   */
  static validateEncryptionParams(key: Buffer, iv?: Buffer, tag?: Buffer): void {
    if (!key || key.length !== this.keyLength) {
      throw new Error(`Invalid key: must be ${this.keyLength} bytes`);
    }
    
    if (iv && iv.length !== this.ivLength) {
      throw new Error(`Invalid IV: must be ${this.ivLength} bytes`);
    }
    
    if (tag && tag.length !== this.tagLength) {
      throw new Error(`Invalid tag: must be ${this.tagLength} bytes`);
    }
  }
}

/**
 * Encryption decorator for model fields
 */
export function Encrypted(target: any, propertyKey: string) {
  const privateKey = `_${propertyKey}`;
  
  Object.defineProperty(target, propertyKey, {
    get: function() {
      return this[privateKey];
    },
    set: function(value: any) {
      this[privateKey] = value;
      this[`${propertyKey}_encrypted`] = true;
    },
    enumerable: true,
    configurable: true
  });
}

/**
 * Field encryption metadata
 */
export interface EncryptionMetadata {
  encryptedFields: string[];
  encryptionVersion: string;
  keyId: string;
}

/**
 * Helper function to get sensitive fields for different models
 */
export const SENSITIVE_FIELDS = {
  User: [
    'name', 'email', 'dateOfBirth', 'bio', 'interests', 'location',
    'height', 'weight', 'hometown', 'job', 'education', 'lookingFor',
    'drinking', 'smoking', 'kids', 'zodiac', 'religion', 'avgLandmarkFeatures',
    'swipeFatigue'
  ],
  Chat: [
    'messages', 'encryptionKey'
  ],
  Match: [
    'secretMessage', 'encryptedMatch'
  ],
  BackdoorProfile: [
    'pillowTalkLetter', 'encryptedPreferences', 'intentTags', 'interests'
  ],
  NinjaProfile: [
    'anonymousName', 'shortIntro', 'voiceMessage'
  ],
  RoamProfile: [
    'emergencyContact', 'activityHistory', 'gamification', 'location'
  ],
  DatingPost: [
    'caption', 'location', 'comments'
  ],
  NotificationHistory: [
    'title', 'body', 'data'
  ],
  BackdoorChat: [
    'messages', 'encryptionKey', 'lastMessage'
  ],
  NinjaChat: [
    'messages', 'lastMessage'
  ],
  ActivityPlan: [
    'description', 'location', 'meetupDetails', 'feedback', 'emergencyContact'
  ],
  UserGamification: [
    'dailyActivity', 'emergencyContact'
  ],
  NinjaChatRequest: [
    'firstMessage'
  ],
  PointTransaction: [
    'metadata'
  ],
  QuizTemplate: [
    'question', 'explanation'
  ],
  RoamChat: [
    'messages', 'emergencyContact'
  ],
  UserCategoryPreferences: [
    'categoryInteractions', 'mlInsights'
  ],
  UserChallenge: [
    'progress', 'feedback'
  ],
  UserPreferenceProfile: [
    'learnedPreferences', 'behaviorPatterns'
  ],
  UserReward: [
    'rewardHistory'
  ]
};

export default EncryptionUtils;