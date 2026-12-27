/**
 * Security Types and Interfaces
 * Defines core security interfaces for encryption, rate limiting, and monitoring
 */

export interface EncryptionService {
  encryptResponse(data: any, keyId: string): Promise<EncryptedResponse>;
  decryptRequest(encryptedData: string, keyId: string): Promise<any>;
  rotateKeys(): Promise<void>;
  getActiveKeyId(): string;
}

export interface EncryptedResponse {
  data: string;
  keyId: string;
  timestamp: number;
  signature: string;
}

export interface IRateLimitServiceInterface {
  checkLimit(identifier: string, endpoint: string): Promise<RateLimitResult>;
  incrementCounter(identifier: string, endpoint: string): Promise<void>;
  blockIP(ip: string, duration: number): Promise<void>;
  getBlockedIPs(): Promise<string[]>;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
}

export interface SecurityScannerService {
  scanFile(file: Buffer, filename: string): Promise<ScanResult>;
  scanContent(content: string, type: ContentType): Promise<ContentScanResult>;
  quarantineFile(fileId: string): Promise<void>;
  generateSecurityCertificate(fileId: string): Promise<SecurityCertificate>;
}

export interface ScanResult {
  scanId: string;
  clean: boolean;
  threats: Threat[];
  timestamp: number;
  scanDuration: number;
  status: ScanStatus;
  engineResults: ScanEngineResult[];
}

export interface ScanEngineResult {
  engineName: string;
  threats: Threat[];
  scanDuration: number;
}

export interface ContentScanResult {
  appropriate: boolean;
  flags: string[];
  confidence: number;
  scanId: string;
  moderationActions: ModerationAction[];
}

export interface ModerationAction {
  action: 'block' | 'flag' | 'review' | 'allow';
  reason: string;
  confidence: number;
}

export enum ThreatType {
  MALWARE = 'malware',
  VIRUS = 'virus',
  SUSPICIOUS_FILE = 'suspicious_file',
  POLICY_VIOLATION = 'policy_violation',
  INAPPROPRIATE_CONTENT = 'inappropriate_content',
  SCAN_ERROR = 'scan_error'
}

export interface Threat {
  type: ThreatType;
  name: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  confidence: number;
}

export enum ScanStatus {
  PENDING = 'pending',
  SCANNING = 'scanning',
  CLEAN = 'clean',
  INFECTED = 'infected',
  BLOCKED = 'blocked',
  ERROR = 'error'
}

export enum CertificateStatus {
  VALID = 'valid',
  EXPIRED = 'expired',
  REVOKED = 'revoked'
}

export interface SecurityCertificate {
  certificateId: string;
  fileId: string;
  filename: string;
  fileHash: string;
  scanId: string;
  issuedAt: Date;
  expiresAt: Date;
  issuer: string;
  status: CertificateStatus;
  scanSummary: {
    clean: boolean;
    threatCount: number;
    scanDuration: number;
    enginesUsed: string[];
  };
  signature: string;
  userId?: string;
  revokedAt?: Date;
  revokedBy?: string;
  revocationReason?: string;
}

export enum QuarantineStatus {
  QUARANTINED = 'quarantined',
  RELEASED = 'released',
  DELETED = 'deleted'
}

export interface QuarantineRecord {
  quarantineId: string;
  fileId: string;
  originalFilename: string;
  quarantinedAt: Date;
  reason: string;
  status: QuarantineStatus;
  metadata?: Record<string, any>;
  encrypted?: boolean;
  releasedAt?: Date;
  releasedBy?: string;
  deletedAt?: Date;
  deletedBy?: string;
}

export type ContentType = 'image' | 'video' | 'audio' | 'document' | 'text';

export interface E2EEncryptionService {
  generateKeyPair(): Promise<KeyPair>;
  encryptMessage(message: string, recipientPublicKey: string): Promise<EncryptedMessage>;
  decryptMessage(encryptedMessage: EncryptedMessage, privateKey: string): Promise<string>;
  establishSecureChannel(userId1: string, userId2: string): Promise<SecureChannel>;
}

export interface KeyPair {
  publicKey: string;
  privateKey: string;
  keyId: string;
  createdAt: Date;
}

export interface EncryptedMessage {
  ciphertext: string;
  ephemeralPublicKey: string;
  nonce: string;
  tag: string;
}

export interface SecureChannel {
  channelId: string;
  participants: string[];
  sharedSecret: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface SecurityEvent {
  eventId: string;
  type: 'authentication' | 'authorization' | 'data_access' | 'suspicious_activity' | 'rate_limit' | 'encryption_failure';
  severity: 'info' | 'warning' | 'error' | 'critical';
  userId?: string;
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
  details: Record<string, any>;
  resolved: boolean;
  resolvedAt?: Date;
  resolvedBy?: string;
}

export interface AuditLog {
  logId: string;
  userId?: string;
  action: string;
  resource: string;
  timestamp: Date;
  ipAddress: string;
  userAgent: string;
  requestId: string;
  changes?: {
    before: Record<string, any>;
    after: Record<string, any>;
  };
  metadata: Record<string, any>;
}

export interface SecurityHeaders {
  'Strict-Transport-Security': string;
  'Content-Security-Policy': string;
  'X-Frame-Options': string;
  'X-Content-Type-Options': string;
  'Referrer-Policy': string;
  'Permissions-Policy': string;
  'X-API-Version'?: string;
  'Cache-Control'?: string;
  'X-Download-Options'?: string;
  [key: string]: string | undefined;
}

export interface SecurityMiddlewareOptions {
  enableEncryption: boolean;
  enableRateLimit: boolean;
  enableSecurityHeaders: boolean;
  enableAuditLogging: boolean;
  rateLimitConfig?: RateLimitConfig;
  encryptionConfig?: EncryptionConfig;
}

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  skipSuccessfulRequests: boolean;
  skipFailedRequests: boolean;
  keyGenerator?: (req: any) => string;
}

export interface EncryptionConfig {
  algorithm: string;
  keyLength: number;
  ivLength: number;
  tagLength: number;
  keyRotationInterval: number;
  enableFieldLevelEncryption: boolean;
  sensitiveFields: string[];
}

export enum SecurityErrorCodes {
  AUTHENTICATION_FAILED = 'AUTH_001',
  AUTHORIZATION_DENIED = 'AUTH_002',
  RATE_LIMIT_EXCEEDED = 'RATE_001',
  ENCRYPTION_FAILED = 'ENC_001',
  MALWARE_DETECTED = 'SEC_001',
  FRAUD_DETECTED = 'FRAUD_001',
  INVALID_INPUT = 'VAL_001',
  SUSPICIOUS_ACTIVITY = 'SEC_002'
}

export interface SecurityError extends Error {
  code: SecurityErrorCodes;
  statusCode: number;
  details?: Record<string, any>;
  timestamp: Date;
}

export interface RequestContext {
  requestId: string;
  userId?: string;
  ipAddress: string;
  userAgent: string;
  endpoint: string;
  method: string;
  timestamp: Date;
}