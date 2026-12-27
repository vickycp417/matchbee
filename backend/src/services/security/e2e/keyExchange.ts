import crypto from 'crypto';
import { SignalProtocolService, KeyBundle, SessionState } from './signalProtocol';
import { KeyManagementService } from '../keyManagement';

export interface KeyExchangeRequest {
  fromUserId: string;
  toUserId: string;
  keyBundle: KeyBundle;
  timestamp: Date;
  nonce: string;
}

export interface KeyExchangeResponse {
  fromUserId: string;
  toUserId: string;
  keyBundle: KeyBundle;
  sessionId: string;
  timestamp: Date;
  signature: string;
}

export interface SecureChannel {
  sessionId: string;
  participants: string[];
  sessionState: SessionState;
  createdAt: Date;
  lastUsed: Date;
  isActive: boolean;
}

/**
 * Key Exchange Service for establishing secure E2E encrypted channels
 * Handles the initial key exchange process between users
 */
export class KeyExchangeService {
  private signalProtocol: SignalProtocolService;
  private keyManager: KeyManagementService;
  private activeSessions: Map<string, SecureChannel> = new Map();

  constructor() {
    this.signalProtocol = new SignalProtocolService();
    this.keyManager = new KeyManagementService();
  }

  /**
   * Initiates key exchange with another user
   */
  async initiateKeyExchange(fromUserId: string, toUserId: string): Promise<KeyExchangeRequest> {
    // Generate key bundle for the initiating user
    const keyBundle = await this.signalProtocol.createKeyBundle(fromUserId);
    
    // Create nonce for replay protection
    const nonce = crypto.randomBytes(16).toString('hex');

    const keyExchangeRequest: KeyExchangeRequest = {
      fromUserId,
      toUserId,
      keyBundle,
      timestamp: new Date(),
      nonce
    };

    // Store the request temporarily for verification
    await this.storeKeyExchangeRequest(keyExchangeRequest);

    return keyExchangeRequest;
  }

  /**
   * Responds to a key exchange request
   */
  async respondToKeyExchange(
    request: KeyExchangeRequest,
    respondingUserId: string
  ): Promise<KeyExchangeResponse> {
    // Verify the request is valid and not expired
    await this.verifyKeyExchangeRequest(request);

    // Generate key bundle for the responding user
    const responseKeyBundle = await this.signalProtocol.createKeyBundle(respondingUserId);

    // Establish session from responder's side
    const sessionState = await this.signalProtocol.establishSession(
      respondingUserId,
      request.fromUserId,
      request.keyBundle
    );

    // Create secure channel
    const secureChannel: SecureChannel = {
      sessionId: sessionState.sessionId,
      participants: [request.fromUserId, respondingUserId],
      sessionState,
      createdAt: new Date(),
      lastUsed: new Date(),
      isActive: true
    };

    // Store the secure channel
    this.activeSessions.set(sessionState.sessionId, secureChannel);
    await this.persistSecureChannel(secureChannel);

    // Sign the response for authenticity
    const responseData = JSON.stringify({
      fromUserId: respondingUserId,
      toUserId: request.fromUserId,
      keyBundle: responseKeyBundle,
      sessionId: sessionState.sessionId,
      timestamp: new Date()
    });

    const identityKeyId = `identity_${respondingUserId}`;
    const identityPrivateKey = await this.keyManager.getKey(identityKeyId);
    const signature = crypto.sign('sha256', Buffer.from(responseData), identityPrivateKey);

    const response: KeyExchangeResponse = {
      fromUserId: respondingUserId,
      toUserId: request.fromUserId,
      keyBundle: responseKeyBundle,
      sessionId: sessionState.sessionId,
      timestamp: new Date(),
      signature: signature.toString('base64')
    };

    return response;
  }

  /**
   * Completes key exchange from initiator's side
   */
  async completeKeyExchange(
    response: KeyExchangeResponse,
    initiatorUserId: string
  ): Promise<SecureChannel> {
    // Verify the response signature
    await this.verifyKeyExchangeResponse(response);

    // Establish session from initiator's side
    const sessionState = await this.signalProtocol.establishSession(
      initiatorUserId,
      response.fromUserId,
      response.keyBundle
    );

    // Update session ID to match the responder's
    sessionState.sessionId = response.sessionId;

    // Create secure channel
    const secureChannel: SecureChannel = {
      sessionId: response.sessionId,
      participants: [initiatorUserId, response.fromUserId],
      sessionState,
      createdAt: new Date(),
      lastUsed: new Date(),
      isActive: true
    };

    // Store the secure channel
    this.activeSessions.set(response.sessionId, secureChannel);
    await this.persistSecureChannel(secureChannel);

    return secureChannel;
  }

  /**
   * Gets an active secure channel between two users
   */
  async getSecureChannel(userId1: string, userId2: string): Promise<SecureChannel | null> {
    // Check in-memory cache first
    for (const [sessionId, channel] of this.activeSessions) {
      if (channel.participants.includes(userId1) && channel.participants.includes(userId2)) {
        return channel;
      }
    }

    // Load from persistent storage
    return await this.loadSecureChannel(userId1, userId2);
  }

  /**
   * Gets a secure channel by session ID
   */
  async getSecureChannelById(sessionId: string): Promise<SecureChannel | null> {
    // Check in-memory cache first
    if (this.activeSessions.has(sessionId)) {
      return this.activeSessions.get(sessionId)!;
    }

    // Load from persistent storage
    return await this.loadSecureChannelById(sessionId);
  }

  /**
   * Updates session state after message encryption/decryption
   */
  async updateSessionState(sessionId: string, newSessionState: SessionState): Promise<void> {
    const channel = await this.getSecureChannelById(sessionId);
    if (!channel) {
      throw new Error('Secure channel not found');
    }

    channel.sessionState = newSessionState;
    channel.lastUsed = new Date();

    // Update in-memory cache
    this.activeSessions.set(sessionId, channel);

    // Persist the updated channel
    await this.persistSecureChannel(channel);
  }

  /**
   * Rotates keys for forward secrecy
   */
  async rotateSessionKeys(sessionId: string): Promise<void> {
    const channel = await this.getSecureChannelById(sessionId);
    if (!channel) {
      throw new Error('Secure channel not found');
    }

    // Generate new ephemeral key
    const newEphemeralKey = this.signalProtocol.generateKeyPair();
    
    // For simplicity, we'll rotate with a dummy remote ephemeral key
    // In a real implementation, this would involve coordination with the other party
    const dummyRemoteEphemeralKey = this.signalProtocol.generateKeyPair().publicKey;

    // Rotate the keys
    const rotatedSessionState = this.signalProtocol.rotateKeys(
      channel.sessionState,
      newEphemeralKey.privateKey,
      dummyRemoteEphemeralKey
    );

    // Update the session
    await this.updateSessionState(sessionId, rotatedSessionState);
  }

  /**
   * Deactivates a secure channel
   */
  async deactivateSecureChannel(sessionId: string): Promise<void> {
    const channel = await this.getSecureChannelById(sessionId);
    if (channel) {
      channel.isActive = false;
      this.activeSessions.delete(sessionId);
      await this.persistSecureChannel(channel);
    }
  }

  /**
   * Cleans up expired sessions
   */
  async cleanupExpiredSessions(): Promise<void> {
    const expirationTime = 24 * 60 * 60 * 1000; // 24 hours
    const now = new Date();

    for (const [sessionId, channel] of this.activeSessions) {
      if (now.getTime() - channel.lastUsed.getTime() > expirationTime) {
        await this.deactivateSecureChannel(sessionId);
      }
    }
  }

  /**
   * Verifies a key exchange request
   */
  private async verifyKeyExchangeRequest(request: KeyExchangeRequest): Promise<void> {
    // Check if request is not expired (5 minutes)
    const expirationTime = 5 * 60 * 1000;
    const now = new Date();
    
    if (now.getTime() - request.timestamp.getTime() > expirationTime) {
      throw new Error('Key exchange request expired');
    }

    // Verify the signed pre-key in the key bundle
    const isValidSignature = this.signalProtocol.verifySignedPreKey(
      request.keyBundle.signedPreKey,
      request.keyBundle.identityKey
    );

    if (!isValidSignature) {
      throw new Error('Invalid signed pre-key signature');
    }

    // Additional verification can be added here (e.g., user authentication)
  }

  /**
   * Verifies a key exchange response
   */
  private async verifyKeyExchangeResponse(response: KeyExchangeResponse): Promise<void> {
    // Verify the response signature
    const responseData = JSON.stringify({
      fromUserId: response.fromUserId,
      toUserId: response.toUserId,
      keyBundle: response.keyBundle,
      sessionId: response.sessionId,
      timestamp: response.timestamp
    });

    const signature = Buffer.from(response.signature, 'base64');
    const isValidSignature = crypto.verify(
      'sha256',
      Buffer.from(responseData),
      response.keyBundle.identityKey,
      signature
    );

    if (!isValidSignature) {
      throw new Error('Invalid key exchange response signature');
    }

    // Verify the signed pre-key
    const isValidPreKeySignature = this.signalProtocol.verifySignedPreKey(
      response.keyBundle.signedPreKey,
      response.keyBundle.identityKey
    );

    if (!isValidPreKeySignature) {
      throw new Error('Invalid signed pre-key signature in response');
    }
  }

  /**
   * Stores key exchange request temporarily
   */
  private async storeKeyExchangeRequest(request: KeyExchangeRequest): Promise<void> {
    // In a real implementation, this would store in a database or cache
    // For now, we'll use in-memory storage with TTL
    const key = `key_exchange_${request.fromUserId}_${request.toUserId}_${request.nonce}`;
    // Implementation would store in Redis or similar with TTL
    console.log(`Storing key exchange request: ${key}`);
  }

  /**
   * Persists secure channel to storage
   */
  private async persistSecureChannel(channel: SecureChannel): Promise<void> {
    // In a real implementation, this would store in a database
    // The session state should be encrypted before storage
    console.log(`Persisting secure channel: ${channel.sessionId}`);
  }

  /**
   * Loads secure channel from storage
   */
  private async loadSecureChannel(userId1: string, userId2: string): Promise<SecureChannel | null> {
    // In a real implementation, this would load from a database
    console.log(`Loading secure channel for users: ${userId1}, ${userId2}`);
    return null;
  }

  /**
   * Loads secure channel by ID from storage
   */
  private async loadSecureChannelById(sessionId: string): Promise<SecureChannel | null> {
    // In a real implementation, this would load from a database
    console.log(`Loading secure channel by ID: ${sessionId}`);
    return null;
  }
}

export default KeyExchangeService;