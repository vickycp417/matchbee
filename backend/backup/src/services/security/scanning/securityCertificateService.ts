import crypto from 'crypto';
import { logger } from '../../../utils/logger';
import { SecurityCertificate, CertificateStatus, ScanResult } from '../../../types/security';

export interface CertificateConfig {
  certificateValidityDays: number;
  signingKey: string;
  issuerName: string;
}

export class SecurityCertificateService {
  private config: CertificateConfig;

  constructor(config?: Partial<CertificateConfig>) {
    this.config = {
      certificateValidityDays: 30,
      signingKey: process.env.CERTIFICATE_SIGNING_KEY || 'default-signing-key',
      issuerName: 'Dating App Security Scanner',
      ...config
    };
  }

  /**
   * Generate security certificate for a clean file
   */
  async generateSecurityCertificate(
    fileId: string,
    filename: string,
    fileHash: string,
    scanResult: ScanResult,
    userId?: string
  ): Promise<SecurityCertificate> {
    try {
      const certificateId = crypto.randomUUID();
      const issuedAt = new Date();
      const expiresAt = new Date();
      expiresAt.setDate(issuedAt.getDate() + this.config.certificateValidityDays);

      // Create certificate data
      const certificateData = {
        certificateId,
        fileId,
        filename,
        fileHash,
        scanId: scanResult.scanId,
        issuedAt,
        expiresAt,
        issuer: this.config.issuerName,
        status: CertificateStatus.VALID,
        scanSummary: {
          clean: scanResult.clean,
          threatCount: scanResult.threats.length,
          scanDuration: scanResult.scanDuration,
          enginesUsed: scanResult.engineResults.map(r => r.engineName)
        },
        userId
      };

      // Generate digital signature
      const signature = await this.signCertificate(certificateData);

      const certificate: SecurityCertificate = {
        ...certificateData,
        signature
      };

      logger.info('Security certificate generated', {
        certificateId,
        fileId,
        filename,
        scanId: scanResult.scanId,
        expiresAt
      });

      return certificate;

    } catch (error) {
      logger.error('Failed to generate security certificate', {
        fileId,
        filename,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Verify security certificate
   */
  async verifyCertificate(certificate: SecurityCertificate): Promise<{
    valid: boolean;
    reason?: string;
  }> {
    try {
      // Check certificate status
      if (certificate.status !== CertificateStatus.VALID) {
        return {
          valid: false,
          reason: `Certificate status is ${certificate.status}`
        };
      }

      // Check expiration
      if (new Date() > certificate.expiresAt) {
        return {
          valid: false,
          reason: 'Certificate has expired'
        };
      }

      // Verify digital signature
      const isSignatureValid = await this.verifySignature(certificate);
      if (!isSignatureValid) {
        return {
          valid: false,
          reason: 'Invalid digital signature'
        };
      }

      // Check if file was actually clean
      if (!certificate.scanSummary.clean) {
        return {
          valid: false,
          reason: 'Certificate was issued for a file that was not clean'
        };
      }

      logger.debug('Certificate verification successful', {
        certificateId: certificate.certificateId,
        fileId: certificate.fileId
      });

      return { valid: true };

    } catch (error) {
      logger.error('Certificate verification failed', {
        certificateId: certificate.certificateId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return {
        valid: false,
        reason: 'Certificate verification error'
      };
    }
  }

  /**
   * Revoke security certificate
   */
  async revokeCertificate(
    certificateId: string,
    reason: string,
    revokedBy: string
  ): Promise<SecurityCertificate> {
    try {
      // In a real implementation, this would update the certificate in a database
      // For now, we'll create a revoked certificate object
      const revokedCertificate: Partial<SecurityCertificate> = {
        certificateId,
        status: CertificateStatus.REVOKED,
        revokedAt: new Date(),
        revokedBy,
        revocationReason: reason
      };

      logger.warn('Security certificate revoked', {
        certificateId,
        reason,
        revokedBy
      });

      return revokedCertificate as SecurityCertificate;

    } catch (error) {
      logger.error('Failed to revoke certificate', {
        certificateId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Check if file needs re-scanning based on certificate
   */
  async needsRescanning(certificate: SecurityCertificate, currentFileHash: string): Promise<{
    needsRescan: boolean;
    reason?: string;
  }> {
    try {
      // Check if certificate is still valid
      const verification = await this.verifyCertificate(certificate);
      if (!verification.valid) {
        return {
          needsRescan: true,
          reason: verification.reason
        };
      }

      // Check if file has been modified (hash changed)
      if (certificate.fileHash !== currentFileHash) {
        return {
          needsRescan: true,
          reason: 'File has been modified since last scan'
        };
      }

      // Check if certificate is close to expiration (within 7 days)
      const daysUntilExpiration = Math.ceil(
        (certificate.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );

      if (daysUntilExpiration <= 7) {
        return {
          needsRescan: true,
          reason: 'Certificate is close to expiration'
        };
      }

      return { needsRescan: false };

    } catch (error) {
      logger.error('Failed to check if file needs rescanning', {
        certificateId: certificate.certificateId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return {
        needsRescan: true,
        reason: 'Error checking certificate status'
      };
    }
  }

  /**
   * Get certificate statistics
   */
  async getCertificateStats(): Promise<{
    totalCertificates: number;
    validCertificates: number;
    expiredCertificates: number;
    revokedCertificates: number;
    expiringWithin7Days: number;
  }> {
    // In a real implementation, this would query a database
    // For now, return mock statistics
    return {
      totalCertificates: 0,
      validCertificates: 0,
      expiredCertificates: 0,
      revokedCertificates: 0,
      expiringWithin7Days: 0
    };
  }

  /**
   * Generate certificate chain for audit purposes
   */
  async generateCertificateChain(fileId: string): Promise<SecurityCertificate[]> {
    // In a real implementation, this would retrieve all certificates for a file
    // For now, return empty array
    return [];
  }

  /**
   * Sign certificate data
   */
  private async signCertificate(certificateData: Omit<SecurityCertificate, 'signature'>): Promise<string> {
    try {
      // Create canonical representation of certificate data
      const canonicalData = this.canonicalizeCertificateData(certificateData);
      
      // Create HMAC signature
      const hmac = crypto.createHmac('sha256', this.config.signingKey);
      hmac.update(canonicalData);
      const signature = hmac.digest('hex');

      return signature;

    } catch (error) {
      logger.error('Failed to sign certificate', {
        certificateId: certificateData.certificateId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Verify certificate signature
   */
  private async verifySignature(certificate: SecurityCertificate): Promise<boolean> {
    try {
      // Extract signature and create certificate data without signature
      const { signature, ...certificateData } = certificate;
      
      // Generate expected signature
      const expectedSignature = await this.signCertificate(certificateData);
      
      // Compare signatures using constant-time comparison
      return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expectedSignature, 'hex')
      );

    } catch (error) {
      logger.error('Failed to verify certificate signature', {
        certificateId: certificate.certificateId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Create canonical representation of certificate data for signing
   */
  private canonicalizeCertificateData(certificateData: Omit<SecurityCertificate, 'signature'>): string {
    // Create a deterministic string representation
    const canonicalObject = {
      certificateId: certificateData.certificateId,
      fileId: certificateData.fileId,
      filename: certificateData.filename,
      fileHash: certificateData.fileHash,
      scanId: certificateData.scanId,
      issuedAt: certificateData.issuedAt.toISOString(),
      expiresAt: certificateData.expiresAt.toISOString(),
      issuer: certificateData.issuer,
      status: certificateData.status,
      scanSummary: {
        clean: certificateData.scanSummary.clean,
        threatCount: certificateData.scanSummary.threatCount,
        scanDuration: certificateData.scanSummary.scanDuration,
        enginesUsed: certificateData.scanSummary.enginesUsed.sort() // Sort for consistency
      },
      userId: certificateData.userId || null
    };

    return JSON.stringify(canonicalObject);
  }

  /**
   * Validate certificate format
   */
  validateCertificateFormat(certificate: any): certificate is SecurityCertificate {
    const requiredFields = [
      'certificateId',
      'fileId',
      'filename',
      'fileHash',
      'scanId',
      'issuedAt',
      'expiresAt',
      'issuer',
      'status',
      'scanSummary',
      'signature'
    ];

    for (const field of requiredFields) {
      if (!(field in certificate)) {
        logger.warn('Invalid certificate format - missing field', {
          missingField: field,
          certificateId: certificate.certificateId
        });
        return false;
      }
    }

    // Validate scan summary structure
    if (!certificate.scanSummary || 
        typeof certificate.scanSummary.clean !== 'boolean' ||
        typeof certificate.scanSummary.threatCount !== 'number' ||
        !Array.isArray(certificate.scanSummary.enginesUsed)) {
      logger.warn('Invalid certificate format - invalid scan summary', {
        certificateId: certificate.certificateId
      });
      return false;
    }

    return true;
  }
}