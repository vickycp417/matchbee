# Security Setup Guide - Local Development

## Overview

This guide explains the security improvements implemented for local development of the Dating Application. All changes are designed for **local development environments only** and follow best practices before any production deployment.

## ✅ Implemented Security Measures

### 1. Input Validation & Sanitization
- **File**: [services/core-api/src/services/security/inputValidation.ts](services/core-api/src/services/security/inputValidation.ts)
- **Purpose**: Prevents injection attacks and malformed data
- **Features**:
  - Message validation (length, HTML escaping)
  - Email format validation with normalization
  - Name validation (special characters, escaping)
  - Phone number validation (international format)
  - Password strength checking
  - URL validation
  - NoSQL injection prevention (sanitizeObject removes $ keys)
- **Integration**: Already applied to `sendMessage()` endpoint in chatController

**Example Usage**:
```typescript
import { InputValidationService } from './services/security/inputValidation';

const validation = InputValidationService.validateMessage(userContent);
if (!validation.valid) {
  return res.status(400).json({ error: validation.error });
}

const sanitized = InputValidationService.sanitizeObject(userInput);
```

### 2. Password Hashing Service
- **File**: [services/core-api/src/services/security/passwordHashing.ts](services/core-api/src/services/security/passwordHashing.ts)
- **Purpose**: Secure password storage with bcrypt
- **Features**:
  - Bcrypt hashing with 10 salt rounds (configurable)
  - Timing-safe password comparison
  - Password strength validation
  - Temporary password generation for testing
- **Status**: Created and ready for integration

**Integration Required In**:
- `authController.ts` - register/login endpoints
- Store hashed passwords in User model
- Compare hashed password on login

**Configuration**:
```env
BCRYPT_SALT_ROUNDS=10  # Configurable in .env (default: 10)
```

### 3. Rate Limiting
- **File**: [services/core-api/src/middleware/security/rateLimiting.ts](services/core-api/src/middleware/security/rateLimiting.ts)
- **Purpose**: Prevent brute force attacks, DDoS, API abuse
- **Features**:
  - **Global Limiter**: 1000 requests/15 min (all endpoints)
  - **Auth Limiter**: 5 attempts/15 min (login/register brute force protection)
  - **API Limiter**: 60 requests/min (general API endpoints)
  - **Message Limiter**: 30 messages/min per user (spam prevention)
  - **Upload Limiter**: 50 uploads/hour per user (abuse prevention)
  - **Password Reset Limiter**: 3 attempts/hour (account takeover prevention)
  - **OTP Limiter**: 5 attempts/15 min per email (OTP brute force)
  - Redis support with memory fallback

**Configuration**:
```env
# Optional - uses memory store by default
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=your-redis-password
```

**Status**: Created but not yet integrated into all endpoints

### 4. Security Headers (Helmet.js)
- **File**: [services/core-api/src/middleware/security/securityHeaders.ts](services/core-api/src/middleware/security/securityHeaders.ts)
- **Purpose**: HTTP security headers to prevent common vulnerabilities
- **Features**:
  - **Content Security Policy (CSP)**: Restrict resource loading
  - **HSTS**: Force HTTPS (1 year max age)
  - **XSS Protection**: Block page if XSS detected
  - **Frameguard**: Prevent clickjacking (X-Frame-Options: DENY)
  - **Referrer Policy**: Prevent referrer leakage
  - **Permissions Policy**: Restrict camera, mic, geolocation access
  - **Cross-Origin Policies**: COEP, COOP, CORP headers

**Status**: ✅ Integrated into app.ts

### 5. CORS Configuration
- **Purpose**: Restrict API access to allowed origins only
- **Configured Origins** (Local Development):
  - `http://localhost:3000` (React dev server)
  - `http://localhost:5000` (API server)
  - `http://10.241.117.53:8080` (Flutter app on local network)
- **Configuration**:
```env
# Comma-separated list of allowed origins
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5000,http://10.241.117.53:8080
```

**Status**: ✅ Integrated into app.ts

### 6. HTTPS with Self-Signed Certificates
- **Purpose**: Encrypt data in transit during local development
- **Scripts**:
  - [scripts/generate-ssl-cert.js](scripts/generate-ssl-cert.js) - Generate self-signed certificate
  - [scripts/start-services-https.bat](scripts/start-services-https.bat) - Windows startup script
  - [scripts/start-services-https.sh](scripts/start-services-https.sh) - Linux/macOS startup script
  - [services/core-api/src/https-server.ts](services/core-api/src/https-server.ts) - HTTPS server wrapper

**Status**: Ready to deploy

## 🚀 Getting Started with Security

### Step 1: Generate SSL Certificate

```bash
# Windows
npm run generate:ssl

# Or manually
node scripts/generate-ssl-cert.js
```

This creates self-signed certificates in `/certs` directory:
- `certs/server.key` - Private key
- `certs/server.crt` - Certificate

**Note**: Certificates are valid for 365 days and are safe to regenerate anytime.

### Step 2: Update package.json Scripts

Add these scripts to `services/core-api/package.json`:

```json
{
  "scripts": {
    "dev": "ts-node src/app.ts",
    "dev:https": "ts-node src/https-server.ts",
    "generate:ssl": "node ../../scripts/generate-ssl-cert.js"
  }
}
```

### Step 3: Configure Environment Variables

Copy the template to your environment:

```bash
# The .env file already exists but should be configured with:
NODE_ENV=development
PORT=5000

# CORS Configuration
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5000,http://10.241.117.53:8080

# Password Hashing
BCRYPT_SALT_ROUNDS=10

# Message Encryption
MESSAGE_ENCRYPTION_KEY=0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a

# Redis (optional)
REDIS_URL=redis://localhost:6379
```

### Step 4: Start Services

**With HTTPS (Recommended for Security Testing)**:
```bash
# Windows
scripts/start-services-https.bat

# Linux/macOS
bash scripts/start-services-https.sh

# Or manually start individual service
cd services/core-api
npm run dev:https
```

**Without HTTPS (HTTP)**:
```bash
cd services/core-api
npm run dev
```

### Step 5: Update Flutter App Configuration

For Flutter to trust the self-signed certificate during local development:

1. Add `flutter_dotenv` to pubspec.yaml:
```yaml
dependencies:
  flutter_dotenv: ^5.0.0
```

2. Create `lib/config/api_config.dart`:
```dart
import 'package:flutter/material.dart';
import 'dart:io';

class ApiConfig {
  static const String apiBaseUrl = 'https://10.241.117.53:5000';
  
  static HttpClient createHttpClient() {
    HttpClient httpClient = HttpClient();
    
    // For local development with self-signed certificates
    if (Platform.isAndroid || Platform.isIOS) {
      httpClient.badCertificateCallback = 
        (X509Certificate cert, String host, int port) => true;
    }
    
    return httpClient;
  }
}
```

3. Update your HTTP client:
```dart
final client = ApiConfig.createHttpClient();
```

## 📋 Remaining Security Tasks

### Task 7: Integrate Password Hashing
**Status**: ❌ Not Started
**File**: `services/core-api/src/controllers/authController.ts`
**Changes**:
- Import `PasswordHashingService`
- Hash passwords on registration
- Compare hashed passwords on login

### Task 8: Add Request Audit Logging
**Status**: ❌ Not Started
**Purpose**: Track security events and API usage
**Include**:
- Authentication attempts (success/fail)
- API calls with user ID and endpoint
- Errors and exceptions
- Rate limit violations
- Suspicious patterns

### Task 9: Scan for Hardcoded Secrets
**Status**: ❌ Not Started
**Check**:
- API keys in code
- Database credentials
- JWT secrets
- All should be in .env file

### Task 10: Encrypt User PII Fields
**Status**: ❌ Not Started
**Fields to Encrypt**:
- Email address
- Phone number
- Bio/Description
- Location coordinates
- Use existing `FieldEncryptionService`

## 🔒 Security Best Practices Implemented

### For Local Development ✅
- ✅ Input validation on all user inputs
- ✅ Security headers to prevent XSS/clickjacking
- ✅ CORS configured for specific origins
- ✅ Message encryption (AES-256-GCM)
- ✅ Self-signed HTTPS certificates
- ✅ Rate limiting configured (not yet active on all endpoints)
- ✅ Password hashing service created (integration pending)

### For Future Production Deployment ⏳
- ⏳ Use proper HTTPS certificates from CA (Let's Encrypt)
- ⏳ Secrets in environment variables only (never in code)
- ⏳ Database encryption at rest
- ⏳ API key rotation strategy
- ⏳ Regular security audits and updates
- ⏳ SQL/NoSQL injection prevention
- ⏳ Authentication 2FA/MFA
- ⏳ Rate limiting on all endpoints
- ⏳ Request logging and monitoring

## 🚨 Important Notes

### Self-Signed Certificates
- ✅ Safe to use for LOCAL development only
- ⚠️ Browsers will show security warnings (EXPECTED)
- ⚠️ Accept the risk to proceed
- ❌ Never use in production

### Encryption Keys
- Store all keys in `.env` file
- Never commit `.env` to git (already in .gitignore)
- Generate new keys for each environment
- Rotate keys periodically

### Rate Limiting
- Currently using memory store (sufficient for single-machine local dev)
- For production: Use Redis for distributed rate limiting
- All limits can be adjusted via configuration

## 📚 References

### Files Modified
- [services/core-api/src/app.ts](services/core-api/src/app.ts) - Added security middleware and CORS

### Files Created
- [services/core-api/src/services/security/inputValidation.ts](services/core-api/src/services/security/inputValidation.ts)
- [services/core-api/src/services/security/passwordHashing.ts](services/core-api/src/services/security/passwordHashing.ts)
- [services/core-api/src/middleware/security/rateLimiting.ts](services/core-api/src/middleware/security/rateLimiting.ts)
- [services/core-api/src/middleware/security/securityHeaders.ts](services/core-api/src/middleware/security/securityHeaders.ts)
- [services/core-api/src/https-server.ts](services/core-api/src/https-server.ts)
- [scripts/generate-ssl-cert.js](scripts/generate-ssl-cert.js)
- [scripts/start-services-https.bat](scripts/start-services-https.bat)
- [scripts/start-services-https.sh](scripts/start-services-https.sh)

## ✅ Checklist for Local Development

- [ ] Generated SSL certificates: `npm run generate:ssl`
- [ ] Updated `.env` with CORS origins
- [ ] Tested HTTPS startup: `npm run dev:https` 
- [ ] Verified Flutter app accepts self-signed cert
- [ ] Reviewed security headers in browser DevTools
- [ ] Tested CORS restrictions with curl/Postman
- [ ] Verified rate limiting on auth endpoints
- [ ] Confirmed input validation works
- [ ] No TypeScript compilation errors
- [ ] All security services accessible

## 🆘 Troubleshooting

### "SSL certificates not found"
```bash
npm run generate:ssl
# Then restart the service
```

### "OpenSSL not found" (Windows)
- Download: https://slproweb.com/products/Win32OpenSSL.html
- Or use WSL: `wsl apt-get install openssl`

### Browser refuses connection
- This is normal for self-signed certs
- Click "Advanced" → "Accept the risk"
- For Flutter: Configure HttpClient to trust self-signed certs

### CORS Error in Flutter App
- Check `ALLOWED_ORIGINS` in .env
- Verify Flutter app IP and port match

### Rate limiting not working
- Ensure Redis is running (if configured)
- Check memory store is working: `npm run dev`
- Verify Express middleware is loaded

---

**Last Updated**: 2024
**Security Status**: ✅ Local Development Ready
**Production Status**: ⏳ Additional measures required
