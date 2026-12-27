import crypto from 'crypto';
import { apiEncryptionService, EncryptedResponse } from './apiEncryptionService';

export interface EncryptedPointsTransaction {
  encryptedAmount: string;
  encryptedReason: string;
  encryptedMetadata?: string;
  keyId: string;
  nonce: string;
  signature: string;
  timestamp: number;
}

export interface PointsTransactionData {
  userId: string;
  amount: number;
  type: 'earn' | 'spend';
  reason: string;
  category: string;
  metadata?: Record<string, any>;
  source: string;
}

export interface EncryptedPointsResponse {
  success: boolean;
  data: {
    encryptedTransaction: string;
    encryptedBalance: string;
    encryptedHistory?: string;
  };
  keyId: string;
  timestamp: number;
  signature: string;
}

export class PointsEncryptionService {
  private algorithm = 'aes-256-gcm';
  private keySize = 32;

  /**
   * Encrypt points transaction data
   */
  async encryptPointsTransaction(transaction: PointsTransactionData): Promise<EncryptedPointsTransaction> {
    try {
      const keyId = apiEncryptionService.getActiveKeyId();
      const nonce = crypto.randomBytes(12);
      
      // Encrypt sensitive fields separately
      const encryptedAmount = await this.encryptField(transaction.amount.toString(), keyId, nonce);
      const encryptedReason = await this.encryptField(transaction.reason, keyId, nonce);
      const encryptedMetadata = transaction.metadata ? 
        await this.encryptField(JSON.stringify(transaction.metadata), keyId, nonce) : undefined;

      // Create signature for integrity
      const dataToSign = `${transaction.userId}:${encryptedAmount}:${encryptedReason}:${transaction.type}`;
      const signature = this.createTransactionSignature(dataToSign, keyId, nonce);

      return {
        encryptedAmount,
        encryptedReason,
        encryptedMetadata,
        keyId,
        nonce: nonce.toString('hex'),
        signature,
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Points transaction encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt points transaction data
   */
  async decryptPointsTransaction(
    encryptedTransaction: EncryptedPointsTransaction,
    userId: string,
    transactionType: 'earn' | 'spend'
  ): Promise<Partial<PointsTransactionData>> {
    try {
      // Verify signature first
      const dataToVerify = `${userId}:${encryptedTransaction.encryptedAmount}:${encryptedTransaction.encryptedReason}:${transactionType}`;
      const isValid = this.verifyTransactionSignature(
        dataToVerify,
        encryptedTransaction.keyId,
        Buffer.from(encryptedTransaction.nonce, 'hex'),
        encryptedTransaction.signature
      );

      if (!isValid) {
        throw new Error('Transaction signature verification failed');
      }

      // Decrypt fields
      const amount = parseFloat(await this.decryptField(
        encryptedTransaction.encryptedAmount,
        encryptedTransaction.keyId,
        Buffer.from(encryptedTransaction.nonce, 'hex')
      ));

      const reason = await this.decryptField(
        encryptedTransaction.encryptedReason,
        encryptedTransaction.keyId,
        Buffer.from(encryptedTransaction.nonce, 'hex')
      );

      let metadata: Record<string, any> | undefined;
      if (encryptedTransaction.encryptedMetadata) {
        const metadataStr = await this.decryptField(
          encryptedTransaction.encryptedMetadata,
          encryptedTransaction.keyId,
          Buffer.from(encryptedTransaction.nonce, 'hex')
        );
        metadata = JSON.parse(metadataStr);
      }

      return {
        amount,
        reason,
        metadata,
        type: transactionType
      };
    } catch (error) {
      throw new Error(`Points transaction decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt points balance response
   */
  async encryptPointsBalance(balance: {
    currentPoints: number;
    totalEarned: number;
    totalSpent: number;
    pendingPoints: number;
  }): Promise<EncryptedResponse> {
    try {
      const keyId = apiEncryptionService.getActiveKeyId();
      
      return await apiEncryptionService.encryptResponse(balance, keyId);
    } catch (error) {
      throw new Error(`Points balance encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt points history response
   */
  async encryptPointsHistory(history: any[]): Promise<EncryptedResponse> {
    try {
      const keyId = apiEncryptionService.getActiveKeyId();
      
      // Encrypt sensitive fields in each history item
      const encryptedHistory = await Promise.all(
        history.map(async (item) => ({
          ...item,
          amount: await this.encryptField(item.amount.toString(), keyId),
          reason: await this.encryptField(item.reason, keyId),
          metadata: item.metadata ? await this.encryptField(JSON.stringify(item.metadata), keyId) : undefined
        }))
      );
      
      return await apiEncryptionService.encryptResponse(encryptedHistory, keyId);
    } catch (error) {
      throw new Error(`Points history encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt gamification dashboard data
   */
  async encryptGamificationDashboard(dashboardData: {
    points: any;
    streaks: any;
    challenges: any;
    achievements: any;
    leaderboard?: any;
  }): Promise<EncryptedPointsResponse> {
    try {
      const keyId = apiEncryptionService.getActiveKeyId();
      
      // Encrypt each section separately
      const encryptedPoints = await this.encryptField(JSON.stringify(dashboardData.points), keyId);
      const encryptedStreaks = await this.encryptField(JSON.stringify(dashboardData.streaks), keyId);
      const encryptedChallenges = await this.encryptField(JSON.stringify(dashboardData.challenges), keyId);
      const encryptedAchievements = await this.encryptField(JSON.stringify(dashboardData.achievements), keyId);
      
      let encryptedLeaderboard: string | undefined;
      if (dashboardData.leaderboard) {
        encryptedLeaderboard = await this.encryptField(JSON.stringify(dashboardData.leaderboard), keyId);
      }

      const responseData = {
        points: encryptedPoints,
        streaks: encryptedStreaks,
        challenges: encryptedChallenges,
        achievements: encryptedAchievements,
        leaderboard: encryptedLeaderboard
      };

      const encryptedResponse = await apiEncryptionService.encryptResponse(responseData, keyId);
      const signature = this.createResponseSignature(JSON.stringify(responseData), keyId);

      return {
        success: true,
        data: {
          encryptedTransaction: encryptedResponse.data,
          encryptedBalance: encryptedPoints,
          encryptedHistory: encryptedChallenges
        },
        keyId,
        timestamp: Date.now(),
        signature
      };
    } catch (error) {
      throw new Error(`Gamification dashboard encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Encrypt individual field
   */
  private async encryptField(data: string, keyId: string, nonce?: Buffer): Promise<string> {
    try {
      if (!apiEncryptionService.isValidKey(keyId)) {
        throw new Error('Invalid encryption key');
      }

      const fieldNonce = nonce || crypto.randomBytes(12);
      const key = crypto.randomBytes(this.keySize); // This should come from key management
      
      const cipher = crypto.createCipher(this.algorithm, key) as crypto.CipherGCM;
      cipher.setAAD(Buffer.from(keyId));
      
      let encrypted = cipher.update(data, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const authTag = cipher.getAuthTag();
      
      return `${encrypted}:${authTag.toString('hex')}:${fieldNonce.toString('hex')}`;
    } catch (error) {
      throw new Error(`Field encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt individual field
   */
  private async decryptField(encryptedData: string, keyId: string, nonce?: Buffer): Promise<string> {
    try {
      if (!apiEncryptionService.isValidKey(keyId)) {
        throw new Error('Invalid encryption key');
      }

      const [ciphertext, authTagHex, nonceHex] = encryptedData.split(':');
      if (!ciphertext || !authTagHex) {
        throw new Error('Invalid encrypted field format');
      }

      const authTag = Buffer.from(authTagHex, 'hex');
      const fieldNonce = nonce || Buffer.from(nonceHex || '', 'hex');
      const key = crypto.randomBytes(this.keySize); // This should come from key management
      
      const decipher = crypto.createDecipher(this.algorithm, key) as crypto.DecipherGCM;
      decipher.setAAD(Buffer.from(keyId));
      decipher.setAuthTag(authTag);
      
      let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      throw new Error(`Field decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Create transaction signature
   */
  private createTransactionSignature(data: string, keyId: string, nonce: Buffer): string {
    const key = crypto.randomBytes(this.keySize); // This should come from key management
    const hmac = crypto.createHmac('sha256', key);
    hmac.update(data);
    hmac.update(keyId);
    hmac.update(nonce);
    return hmac.digest('hex');
  }

  /**
   * Verify transaction signature
   */
  private verifyTransactionSignature(data: string, keyId: string, nonce: Buffer, signature: string): boolean {
    try {
      const expectedSignature = this.createTransactionSignature(data, keyId, nonce);
      return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSignature, 'hex'));
    } catch (error) {
      return false;
    }
  }

  /**
   * Create response signature
   */
  private createResponseSignature(data: string, keyId: string): string {
    const key = crypto.randomBytes(this.keySize); // This should come from key management
    const hmac = crypto.createHmac('sha256', key);
    hmac.update(data);
    hmac.update(keyId);
    hmac.update(Date.now().toString());
    return hmac.digest('hex');
  }

  /**
   * Validate points transaction integrity
   */
  async validateTransactionIntegrity(
    transaction: EncryptedPointsTransaction,
    originalData: PointsTransactionData
  ): Promise<boolean> {
    try {
      // Decrypt and compare
      const decrypted = await this.decryptPointsTransaction(
        transaction,
        originalData.userId,
        originalData.type
      );

      return (
        decrypted.amount === originalData.amount &&
        decrypted.reason === originalData.reason &&
        JSON.stringify(decrypted.metadata) === JSON.stringify(originalData.metadata)
      );
    } catch (error) {
      console.error('Transaction integrity validation failed:', error);
      return false;
    }
  }

  /**
   * Get encryption statistics for monitoring
   */
  getEncryptionStats(): {
    algorithm: string;
    keySize: number;
    activeTransactions: number;
    encryptionErrors: number;
    decryptionErrors: number;
  } {
    return {
      algorithm: this.algorithm,
      keySize: this.keySize,
      activeTransactions: 0, // This would be tracked in production
      encryptionErrors: 0, // This would be tracked in production
      decryptionErrors: 0 // This would be tracked in production
    };
  }
}

// Singleton instance
export const pointsEncryptionService = new PointsEncryptionService();