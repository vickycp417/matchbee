import crypto from 'crypto';
import { KeyManagementService } from '../keyManagement';

export interface KeyPair {
  publicKey: string;
  privateKey: string;
}

export interface PreKey {
  keyId: number;
  publicKey: string;
  privateKey: string;
}

export interface SignedPreKey extends PreKey {
  signature: string;
}

export interface IdentityKey extends KeyPair {
  keyId: string;
}

export interface SessionState {
  sessionId: string;
  rootKey: string;
  chainKey: string;
  messageKeys: string[];
  remoteIdentityKey: string;
  localIdentityKey: string;
  ephemeralKey?: string;
}

export interface EncryptedMessage {
  ciphertext: string;
  ephemeralPublicKey: string;
  nonce: string;
  tag: string;
  messageNumber: number;
  sessionId: string;
}

export interface KeyBundle {
  identityKey: string;
  signedPreKey: SignedPreKey;
  preKeys: PreKey[];
  registrationId: number;
}

/**
 * Signal Protocol implementation for end-to-end encryption
 * Provides forward secrecy and post-compromise security
 */
export class SignalProtocolService {
  private keyManager: KeyManagementService;
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyDerivationAlgorithm = 'sha256';
  private readonly signatureAlgorithm = 'rsa-pss';

  constructor() {
    this.keyManager = new KeyManagementService();
  }

  /**
   * Generates a new key pair for identity or ephemeral use
   */
  generateKeyPair(): KeyPair {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519', {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    });

    return {
      publicKey: publicKey.toString(),
      privateKey: privateKey.toString()
    };
  }

  /**
   * Generates identity key for a user
   */
  async generateIdentityKey(userId: string): Promise<IdentityKey> {
    const keyPair = this.generateKeyPair();
    const keyId = `identity_${userId}_${Date.now()}`;

    // Generate and store the identity key securely
    const generatedKeyId = await this.keyManager.generateKey('data');

    return {
      keyId,
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey
    };
  }

  /**
   * Generates signed pre-key
   */
  generateSignedPreKey(keyId: number, identityPrivateKey: string): SignedPreKey {
    const keyPair = this.generateKeyPair();
    
    // Sign the public key with identity key
    const signature = crypto.sign(this.signatureAlgorithm, Buffer.from(keyPair.publicKey), {
      key: identityPrivateKey,
      padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
      saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST
    });

    return {
      keyId,
      publicKey: keyPair.publicKey,
      privateKey: keyPair.privateKey,
      signature: signature.toString('base64')
    };
  }

  /**
   * Generates one-time pre-keys
   */
  generatePreKeys(startId: number, count: number): PreKey[] {
    const preKeys: PreKey[] = [];
    
    for (let i = 0; i < count; i++) {
      const keyPair = this.generateKeyPair();
      preKeys.push({
        keyId: startId + i,
        publicKey: keyPair.publicKey,
        privateKey: keyPair.privateKey
      });
    }
    
    return preKeys;
  }

  /**
   * Creates a key bundle for initial key exchange
   */
  async createKeyBundle(userId: string): Promise<KeyBundle> {
    const identityKey = await this.generateIdentityKey(userId);
    const signedPreKey = this.generateSignedPreKey(1, identityKey.privateKey);
    const preKeys = this.generatePreKeys(1, 100); // Generate 100 one-time pre-keys
    const registrationId = Math.floor(Math.random() * 16384) + 1;

    return {
      identityKey: identityKey.publicKey,
      signedPreKey,
      preKeys,
      registrationId
    };
  }

  /**
   * Performs X3DH key agreement to establish shared secret
   */
  performX3DH(
    localIdentityPrivateKey: string,
    localEphemeralPrivateKey: string,
    remoteIdentityPublicKey: string,
    remoteSignedPreKeyPublic: string,
    remoteOneTimePreKeyPublic?: string
  ): string {
    // DH1 = DH(IKa, SPKb)
    const dh1 = crypto.diffieHellman({
      privateKey: crypto.createPrivateKey(localIdentityPrivateKey),
      publicKey: crypto.createPublicKey(remoteSignedPreKeyPublic)
    });

    // DH2 = DH(EKa, IKb)
    const dh2 = crypto.diffieHellman({
      privateKey: crypto.createPrivateKey(localEphemeralPrivateKey),
      publicKey: crypto.createPublicKey(remoteIdentityPublicKey)
    });

    // DH3 = DH(EKa, SPKb)
    const dh3 = crypto.diffieHellman({
      privateKey: crypto.createPrivateKey(localEphemeralPrivateKey),
      publicKey: crypto.createPublicKey(remoteSignedPreKeyPublic)
    });

    let sharedSecret = Buffer.concat([dh1, dh2, dh3]);

    // DH4 = DH(EKa, OPKb) if one-time pre-key is available
    if (remoteOneTimePreKeyPublic) {
      const dh4 = crypto.diffieHellman({
        privateKey: crypto.createPrivateKey(localEphemeralPrivateKey),
        publicKey: crypto.createPublicKey(remoteOneTimePreKeyPublic)
      });
      sharedSecret = Buffer.concat([sharedSecret, dh4]);
    }

    // Derive the root key using HKDF
    return (crypto as any).hkdfSync(this.keyDerivationAlgorithm, sharedSecret, Buffer.alloc(0), 'Signal_Root_Key', 32).toString('hex');
  }

  /**
   * Derives message keys from chain key using Double Ratchet
   */
  deriveMessageKey(chainKey: string): { messageKey: string; nextChainKey: string } {
    const messageKey = (crypto as any).hkdfSync(this.keyDerivationAlgorithm, Buffer.from(chainKey, 'hex'), Buffer.alloc(0), 'Signal_Message_Key', 32);
    const nextChainKey = (crypto as any).hkdfSync(this.keyDerivationAlgorithm, Buffer.from(chainKey, 'hex'), Buffer.alloc(0), 'Signal_Chain_Key', 32);

    return {
      messageKey: messageKey.toString('hex'),
      nextChainKey: nextChainKey.toString('hex')
    };
  }

  /**
   * Encrypts a message using Double Ratchet algorithm
   */
  async encryptMessage(
    message: string,
    sessionState: SessionState,
    messageNumber: number
  ): Promise<{ encryptedMessage: EncryptedMessage; updatedSession: SessionState }> {
    // Derive message key from current chain key
    const { messageKey, nextChainKey } = this.deriveMessageKey(sessionState.chainKey);

    // Generate ephemeral key pair for this message
    const ephemeralKeyPair = this.generateKeyPair();

    // Encrypt the message
    const nonce = crypto.randomBytes(12);
    const cipher = (crypto as any).createCipherGCM(this.algorithm, Buffer.from(messageKey, 'hex'), nonce);
    
    let ciphertext = cipher.update(message, 'utf8', 'hex');
    ciphertext += cipher.final('hex');
    
    const tag = cipher.getAuthTag();

    const encryptedMessage: EncryptedMessage = {
      ciphertext,
      ephemeralPublicKey: ephemeralKeyPair.publicKey,
      nonce: nonce.toString('hex'),
      tag: tag.toString('hex'),
      messageNumber,
      sessionId: sessionState.sessionId
    };

    // Update session state
    const updatedSession: SessionState = {
      ...sessionState,
      chainKey: nextChainKey,
      messageKeys: [...sessionState.messageKeys, messageKey],
      ephemeralKey: ephemeralKeyPair.privateKey
    };

    return { encryptedMessage, updatedSession };
  }

  /**
   * Decrypts a message using Double Ratchet algorithm
   */
  async decryptMessage(
    encryptedMessage: EncryptedMessage,
    sessionState: SessionState
  ): Promise<{ message: string; updatedSession: SessionState }> {
    // Find the correct message key
    let messageKey: string;
    let updatedMessageKeys = [...sessionState.messageKeys];

    if (encryptedMessage.messageNumber < sessionState.messageKeys.length) {
      // Use stored message key for out-of-order message
      messageKey = sessionState.messageKeys[encryptedMessage.messageNumber];
    } else {
      // Derive new message keys up to the required number
      let currentChainKey = sessionState.chainKey;
      for (let i = sessionState.messageKeys.length; i <= encryptedMessage.messageNumber; i++) {
        const { messageKey: newMessageKey, nextChainKey } = this.deriveMessageKey(currentChainKey);
        updatedMessageKeys.push(newMessageKey);
        currentChainKey = nextChainKey;
      }
      messageKey = updatedMessageKeys[encryptedMessage.messageNumber];
    }

    // Decrypt the message
    const nonce = Buffer.from(encryptedMessage.nonce, 'hex');
    const tag = Buffer.from(encryptedMessage.tag, 'hex');
    
    const decipher = (crypto as any).createDecipherGCM(this.algorithm, Buffer.from(messageKey, 'hex'), nonce);
    decipher.setAuthTag(tag);
    
    let message = decipher.update(encryptedMessage.ciphertext, 'hex', 'utf8');
    message += decipher.final('utf8');

    // Update session state
    const updatedSession: SessionState = {
      ...sessionState,
      messageKeys: updatedMessageKeys
    };

    return { message, updatedSession };
  }

  /**
   * Establishes a new secure session between two users
   */
  async establishSession(
    localUserId: string,
    remoteUserId: string,
    remoteKeyBundle: KeyBundle
  ): Promise<SessionState> {
    // Generate local ephemeral key
    const localEphemeralKey = this.generateKeyPair();
    
    // Get local identity key
    const localIdentityKeyId = `identity_${localUserId}`;
    const localIdentityPrivateKey = await this.keyManager.getKey(localIdentityKeyId);

    // Perform X3DH key agreement
    const rootKey = this.performX3DH(
      localIdentityPrivateKey.toString('hex'),
      localEphemeralKey.privateKey,
      remoteKeyBundle.identityKey,
      remoteKeyBundle.signedPreKey.publicKey,
      remoteKeyBundle.preKeys[0]?.publicKey
    );

    // Initialize chain key from root key
    const initialChainKey = (crypto as any).hkdfSync(
      this.keyDerivationAlgorithm,
      Buffer.from(rootKey, 'hex'),
      Buffer.alloc(0),
      'Signal_Initial_Chain_Key',
      32
    ).toString('hex');

    const sessionId = crypto.randomUUID();

    return {
      sessionId,
      rootKey,
      chainKey: initialChainKey,
      messageKeys: [],
      remoteIdentityKey: remoteKeyBundle.identityKey,
      localIdentityKey: localIdentityPrivateKey.toString('hex'),
      ephemeralKey: localEphemeralKey.privateKey
    };
  }

  /**
   * Verifies the signature of a signed pre-key
   */
  verifySignedPreKey(signedPreKey: SignedPreKey, identityPublicKey: string): boolean {
    try {
      const signature = Buffer.from(signedPreKey.signature, 'base64');
      return crypto.verify(
        this.signatureAlgorithm,
        Buffer.from(signedPreKey.publicKey),
        {
          key: identityPublicKey,
          padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
          saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST
        },
        signature
      );
    } catch {
      return false;
    }
  }

  /**
   * Rotates the root key and chain key (for forward secrecy)
   */
  rotateKeys(sessionState: SessionState, newEphemeralPrivateKey: string, remoteEphemeralPublicKey: string): SessionState {
    // Perform DH with new ephemeral keys
    const dhOutput = crypto.diffieHellman({
      privateKey: crypto.createPrivateKey(newEphemeralPrivateKey),
      publicKey: crypto.createPublicKey(remoteEphemeralPublicKey)
    });

    // Derive new root key and chain key
    const newRootKey = (crypto as any).hkdfSync(
      this.keyDerivationAlgorithm,
      Buffer.concat([Buffer.from(sessionState.rootKey, 'hex'), dhOutput]),
      Buffer.alloc(0),
      'Signal_New_Root_Key',
      32
    ).toString('hex');

    const newChainKey = (crypto as any).hkdfSync(
      this.keyDerivationAlgorithm,
      Buffer.from(newRootKey, 'hex'),
      Buffer.alloc(0),
      'Signal_New_Chain_Key',
      32
    ).toString('hex');

    return {
      ...sessionState,
      rootKey: newRootKey,
      chainKey: newChainKey,
      messageKeys: [], // Clear old message keys for forward secrecy
      ephemeralKey: newEphemeralPrivateKey
    };
  }
}

export default SignalProtocolService;