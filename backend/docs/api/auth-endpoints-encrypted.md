# Encrypted Authentication API Documentation

## Overview

All authentication endpoints require **mandatory encryption** for both requests and responses. The API uses AES-256-GCM encryption with the following security features:

- **Request Encryption**: All POST request bodies must be encrypted
- **Response Encryption**: All successful responses are automatically encrypted
- **Key Management**: Uses `FRONTEND_ENCRYPTION_KEY` environment variable
- **Integrity Protection**: Authentication tags prevent tampering
- **Security Headers**: Additional security headers for protection

## Base URL
```
https://your-api-domain.com/api/auth
```

## Encryption Format

### Request Format (Frontend to Backend)
```json
{
  "encrypted": true,
  "data": "base64_encrypted_payload",
  "iv": "base64_initialization_vector", 
  "tag": "base64_authentication_tag"
}
```

### Response Format (Backend to Frontend)
```json
{
  "success": true,
  "encrypted": true,
  "data": "encrypted_payload:auth_tag_hex",
  "keyId": "frontend-key",
  "nonce": "hex_nonce",
  "timestamp": 1640995200000
}
```

## Authentication Endpoints

### 1. User Registration

**Endpoint:** `POST /api/auth/register`

#### Encrypted Request Example
```json
{
  "encrypted": true,
  "data": "eyJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJwYXNzd29yZCI6InNlY3VyZVBhc3MxMjMiLCJuYW1lIjoiSm9obiBEb2UifQ==",
  "iv": "MTIzNDU2Nzg5MGFiY2RlZg==",
  "tag": "YWJjZGVmZ2hpams="
}
```

#### Decrypted Request Payload
```json
{
  "email": "user@example.com",
  "password": "securePass123",
  "name": "John Doe",
  "phone": "+1234567890"
}
```

#### Encrypted Response Example
```json
{
  "success": true,
  "encrypted": true,
  "data": "a1b2c3d4e5f6:9876543210abcdef",
  "keyId": "frontend-key",
  "nonce": "1a2b3c4d5e6f7890",
  "timestamp": 1640995200000
}
```

#### Decrypted Response Payload
```json
{
  "success": true,
  "message": "Registration successful. Please verify your email.",
  "data": {
    "userId": "user_123456",
    "email": "user@example.com",
    "verificationRequired": true
  }
}
```

---

### 2. OTP Verification

**Endpoint:** `POST /api/auth/otp/verify`

#### Encrypted Request Example
```json
{
  "encrypted": true,
  "data": "eyJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJvdHAiOiIxMjM0NTYifQ==",
  "iv": "MTIzNDU2Nzg5MGFiY2RlZg==",
  "tag": "YWJjZGVmZ2hpams="
}
```

#### Decrypted Request Payload
```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

#### Encrypted Response Example
```json
{
  "success": true,
  "encrypted": true,
  "data": "x1y2z3a4b5c6:fedcba0987654321",
  "keyId": "frontend-key", 
  "nonce": "9f8e7d6c5b4a3210",
  "timestamp": 1640995260000
}
```

#### Decrypted Response Payload
```json
{
  "success": true,
  "message": "OTP verified successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "user_123456",
      "email": "user@example.com",
      "name": "John Doe",
      "verified": true
    },
    "expiresIn": 3600
  }
}
```

---

### 3. User Login (Get In)

**Endpoint:** `POST /api/auth/getin`

#### Encrypted Request Example
```json
{
  "encrypted": true,
  "data": "eyJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJwYXNzd29yZCI6InNlY3VyZVBhc3MxMjMifQ==",
  "iv": "MTIzNDU2Nzg5MGFiY2RlZg==",
  "tag": "YWJjZGVmZ2hpams="
}
```

#### Decrypted Request Payload
```json
{
  "email": "user@example.com",
  "password": "securePass123"
}
```

#### Encrypted Response Example
```json
{
  "success": true,
  "encrypted": true,
  "data": "p1q2r3s4t5u6:123456789abcdef0",
  "keyId": "frontend-key",
  "nonce": "0f1e2d3c4b5a6978",
  "timestamp": 1640995320000
}
```

#### Decrypted Response Payload
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "user_123456",
      "email": "user@example.com",
      "name": "John Doe",
      "profileComplete": true,
      "lastLogin": "2023-12-31T23:59:59.000Z"
    },
    "expiresIn": 3600
  }
}
```

---

### 4. Google Authentication

**Endpoint:** `POST /api/auth/google`

#### Encrypted Request Example
```json
{
  "encrypted": true,
  "data": "eyJnb29nbGVUb2tlbiI6Imdvb2dsZV9hY2Nlc3NfdG9rZW5fMTIzNDU2In0=",
  "iv": "MTIzNDU2Nzg5MGFiY2RlZg==",
  "tag": "YWJjZGVmZ2hpams="
}
```

#### Decrypted Request Payload
```json
{
  "googleToken": "google_access_token_123456"
}
```

#### Encrypted Response Example
```json
{
  "success": true,
  "encrypted": true,
  "data": "g1h2i3j4k5l6:abcdef1234567890",
  "keyId": "frontend-key",
  "nonce": "6a7b8c9d0e1f2345",
  "timestamp": 1640995380000
}
```

#### Decrypted Response Payload
```json
{
  "success": true,
  "message": "Google authentication successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "user_789012",
      "email": "user@gmail.com",
      "name": "John Doe",
      "avatar": "https://lh3.googleusercontent.com/...",
      "provider": "google",
      "verified": true
    },
    "isNewUser": false,
    "expiresIn": 3600
  }
}
```

---

### 5. Token Refresh

**Endpoint:** `POST /api/auth/refresh`

#### Encrypted Request Example
```json
{
  "encrypted": true,
  "data": "eyJyZWZyZXNoVG9rZW4iOiJleUpoYkdjaU9pSklVekkxTmlJc0luUjVjQ0k2SWtwWFZDSjkuLi4ifQ==",
  "iv": "MTIzNDU2Nzg5MGFiY2RlZg==",
  "tag": "YWJjZGVmZ2hpams="
}
```

#### Decrypted Request Payload
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Encrypted Response Example
```json
{
  "success": true,
  "encrypted": true,
  "data": "r1s2t3u4v5w6:fedcba9876543210",
  "keyId": "frontend-key",
  "nonce": "5f4e3d2c1b0a9876",
  "timestamp": 1640995440000
}
```

#### Decrypted Response Payload
```json
{
  "success": true,
  "message": "Token refreshed successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 3600
  }
}
```

## Error Responses

### Encryption Errors
```json
{
  "success": false,
  "error": {
    "code": "ENC_001",
    "message": "Request processing failed",
    "timestamp": 1640995200000
  }
}
```

### Missing Encryption
```json
{
  "success": false,
  "error": {
    "code": "ENC_004", 
    "message": "Encrypted request required",
    "timestamp": 1640995200000
  }
}
```

### Validation Errors (Encrypted)
```json
{
  "success": true,
  "encrypted": true,
  "data": "error_encrypted_payload:auth_tag",
  "keyId": "frontend-key",
  "nonce": "error_nonce",
  "timestamp": 1640995200000
}
```

**Decrypted Error Payload:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": {
      "email": "Invalid email format",
      "password": "Password must be at least 8 characters"
    }
  }
}
```

## Security Headers

All responses include these security headers:
```
X-Content-Encrypted: true
X-Encryption-Key-Id: frontend-key
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Encryption-Supported: true
X-Encryption-Version: 1.0
X-Key-Rotation-Interval: 24h
```

## Environment Setup & Key Synchronization

### Backend Environment Configuration

Add the following to your `.env` file:

```env
# Encryption Configuration
FRONTEND_ENCRYPTION_KEY=MySecretKey123456789012345678901
```

**Important Notes:**
- The key must be exactly **32 characters** for AES-256 encryption
- Use the same key across all environments (dev, staging, prod)
- Keep this key secure and never commit it to version control
- Generate a strong, random 32-character key for production

### Frontend Configuration

Your frontend application must use the **exact same key** for encryption/decryption:

```javascript
// Frontend configuration
const ENCRYPTION_KEY = 'MySecretKey123456789012345678901'; // Must match backend

// Or from environment variables
const ENCRYPTION_KEY = process.env.REACT_APP_ENCRYPTION_KEY;
```

### Key Synchronization Requirements

🔑 **Critical**: Both frontend and backend must use the identical encryption key:

1. **Backend**: Uses `process.env.FRONTEND_ENCRYPTION_KEY`
2. **Frontend**: Must use the same key value
3. **Key Format**: Exactly 32 characters (padded/truncated automatically)
4. **Key Rotation**: When rotating keys, update both frontend and backend simultaneously

### Generating Secure Keys

For production, generate a cryptographically secure 32-character key:

```bash
# Generate random 32-character key
node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"

# Or using OpenSSL
openssl rand -hex 16
```

## Implementation Notes

1. **Environment Variable**: Ensure `FRONTEND_ENCRYPTION_KEY` is set in your environment
2. **Key Length**: The encryption key should be 32 bytes (256 bits)
3. **Key Synchronization**: Frontend and backend must use identical keys
4. **Nonce/IV**: Always use random values for each request
5. **Error Handling**: Failed decryption returns HTTP 400 with error code
6. **Content-Type**: Requests must have `Content-Type: application/json`
7. **HTTPS Only**: All endpoints must be accessed over HTTPS in production
8. **Key Security**: Never log or expose encryption keys in client-side code

## Client Implementation Example (JavaScript)

### Complete Encryption/Decryption Service

```javascript
class ApiEncryptionService {
  constructor(encryptionKey) {
    this.encryptionKey = encryptionKey; // Must match backend FRONTEND_ENCRYPTION_KEY
  }

  // Encrypt request data for sending to backend
  async encryptRequest(data) {
    try {
      const keyBuffer = new TextEncoder().encode(
        this.encryptionKey.padEnd(32, '0').slice(0, 32)
      );
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encodedData = new TextEncoder().encode(JSON.stringify(data));
      
      const cryptoKey = await crypto.subtle.importKey(
        'raw', keyBuffer, { name: 'AES-GCM' }, false, ['encrypt']
      );
      
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv }, cryptoKey, encodedData
      );
      
      // Split encrypted data and auth tag
      const encryptedArray = new Uint8Array(encrypted);
      const ciphertext = encryptedArray.slice(0, -16);
      const authTag = encryptedArray.slice(-16);
      
      return {
        encrypted: true,
        data: btoa(String.fromCharCode(...ciphertext)),
        iv: btoa(String.fromCharCode(...iv)),
        tag: btoa(String.fromCharCode(...authTag))
      };
    } catch (error) {
      throw new Error(`Encryption failed: ${error.message}`);
    }
  }

  // Decrypt response data from backend
  async decryptResponse(encryptedResponse) {
    try {
      const keyBuffer = new TextEncoder().encode(
        this.encryptionKey.padEnd(32, '0').slice(0, 32)
      );
      
      const [ciphertext, authTagHex] = encryptedResponse.data.split(':');
      const nonce = new Uint8Array(Buffer.from(encryptedResponse.nonce, 'hex'));
      
      const cryptoKey = await crypto.subtle.importKey(
        'raw', keyBuffer, { name: 'AES-GCM' }, false, ['decrypt']
      );
      
      const ciphertextBuffer = new Uint8Array(Buffer.from(ciphertext, 'base64'));
      const authTag = new Uint8Array(Buffer.from(authTagHex, 'hex'));
      const encryptedData = new Uint8Array([...ciphertextBuffer, ...authTag]);
      
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: nonce }, cryptoKey, encryptedData
      );
      
      return JSON.parse(new TextDecoder().decode(decrypted));
    } catch (error) {
      throw new Error(`Decryption failed: ${error.message}`);
    }
  }
}

// Usage Example
const encryptionService = new ApiEncryptionService('MySecretKey123456789012345678901');

// Making an encrypted API call
async function makeEncryptedRequest(endpoint, data) {
  try {
    // Encrypt the request data
    const encryptedData = await encryptionService.encryptRequest(data);
    
    // Send encrypted request
    const response = await fetch(`/api/auth${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(encryptedData)
    });
    
    const encryptedResponse = await response.json();
    
    // Check if response is encrypted
    if (encryptedResponse.encrypted) {
      // Decrypt the response
      const decryptedData = await encryptionService.decryptResponse(encryptedResponse);
      return decryptedData;
    }
    
    // Return unencrypted response (errors, etc.)
    return encryptedResponse;
    
  } catch (error) {
    console.error('Encrypted request failed:', error);
    throw error;
  }
}

// Example usage for login
async function login(email, password) {
  const loginData = { email, password };
  return await makeEncryptedRequest('/getin', loginData);
}

// Example usage for registration
async function register(userData) {
  return await makeEncryptedRequest('/register', userData);
}
```

### React Hook Example

```javascript
import { useState, useCallback } from 'react';

const useEncryptedApi = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const encryptionService = new ApiEncryptionService(
    process.env.REACT_APP_ENCRYPTION_KEY || 'MySecretKey123456789012345678901'
  );
  
  const makeRequest = useCallback(async (endpoint, data) => {
    setLoading(true);
    setError(null);
    
    try {
      const result = await makeEncryptedRequest(endpoint, data);
      setLoading(false);
      return result;
    } catch (err) {
      setError(err.message);
      setLoading(false);
      throw err;
    }
  }, []);
  
  return { makeRequest, loading, error };
};

// Usage in component
function LoginComponent() {
  const { makeRequest, loading, error } = useEncryptedApi();
  
  const handleLogin = async (email, password) => {
    try {
      const result = await makeRequest('/getin', { email, password });
      console.log('Login successful:', result);
    } catch (error) {
      console.error('Login failed:', error);
    }
  };
  
  return (
    // Your login form JSX
  );
}
```

## Troubleshooting

### Issue: Wrong KeyId in Response

**Problem**: Backend sends UUID keyId like `355cc2f1-afc7-4e31-b0f6-956b95dfb799` instead of `"frontend-key"`

**Solution**: This has been fixed in the middleware. All responses should now return:
```json
{
  "keyId": "frontend-key"  // ✅ Correct
}
```

**If you still see UUID keyIds**: The request decryption is not properly identifying frontend requests. Ensure your request format matches exactly:
```json
{
  "encrypted": true,
  "data": "base64_encrypted_data",
  "iv": "base64_iv", 
  "tag": "base64_auth_tag"
}
```

### Flutter Decryption Fix

If your Flutter app expects `"frontend-key"` but receives a UUID, update your decryption logic to handle both:

```dart
// Temporary compatibility fix
String getActualKeyId(String receivedKeyId) {
  // If it's a UUID format, treat it as frontend-key
  if (receivedKeyId.contains('-') && receivedKeyId.length == 36) {
    return 'frontend-key';
  }
  return receivedKeyId;
}

// In your decryption method
String actualKeyId = getActualKeyId(response['keyId']);
if (actualKeyId == 'frontend-key') {
  // Proceed with frontend decryption
}
```

This documentation provides complete examples for implementing encrypted communication with your auth endpoints on the UI side.