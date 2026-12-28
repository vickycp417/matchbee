# Environment Variables Guide

## Overview

This document outlines all required and optional environment variables for the Dating Application. All sensitive values should be stored in a `.env` file that is **never committed to version control**.

## Security Note

⚠️ **CRITICAL**: Never hardcode secrets in your source code. Always use environment variables!

- ✅ `const key = process.env.JWT_SECRET;` 
- ❌ `const key = 'abc123secret456';`

---

## Required Environment Variables

### Application Configuration

```env
# Node environment (development, staging, production)
NODE_ENV=development

# Server port
PORT=5000

# Service name for logging
SERVICE_NAME=core-api

# Application URLs
APP_URL=http://localhost:5000
FLUTTER_APP_URL=http://10.241.117.53:8080
```

### Database Configuration

```env
# MongoDB connection string
MONGODB_URI=mongodb://localhost:27017/dating-app

# For MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/database?retryWrites=true&w=majority
```

### Authentication & Security

```env
# JWT secret for user authentication tokens
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=your-secret-key-here-change-this

# Service-to-service JWT secret
SERVICE_JWT_SECRET=service-secret-key-here-change-this

# JWT expiration times
JWT_EXPIRATION=24h
REFRESH_TOKEN_EXPIRATION=7d

# Bcrypt salt rounds (10-12 recommended)
BCRYPT_SALT_ROUNDS=10
```

### Encryption Keys

```env
# Message encryption key (AES-256-GCM)
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
MESSAGE_ENCRYPTION_KEY=0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a

# API request/response encryption key (optional)
API_ENCRYPTION_ENABLED=true
API_ENCRYPTION_KEY=your-api-encryption-key-here
```

### CORS Configuration

```env
# Comma-separated list of allowed origins
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5000,http://10.241.117.53:8080
```

---

## Optional Environment Variables

### Firebase Configuration

```env
# Firebase project details
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----
FIREBASE_CLIENT_EMAIL=your-firebase-client-email@appspot.gserviceaccount.com
```

### Cloud Storage (Cloudinary)

```env
# Cloudinary API credentials
CLOUDINARY_CLOUD_NAME=your-cloudinary-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret
```

### Email Service

```env
# Transactional email for login OTPs (Core API only)
RESEND_API_KEY=re_your_server_side_api_key
OTP_FROM_EMAIL=MatchBee <login@your-verified-domain.com>
# Generate a random secret with at least 32 characters; keep it server-side.
OTP_SECRET=your_random_server_side_secret
```

Verify a sending domain in Resend, then use an address on that domain in
`OTP_FROM_EMAIL`. Never put the Resend API key in the Flutter application.

### SMS Service (Twilio)

```env
# Twilio SMS credentials
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

### Social Authentication

```env
# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Facebook OAuth (if implemented)
FACEBOOK_APP_ID=your-facebook-app-id
FACEBOOK_APP_SECRET=your-facebook-app-secret
```

### Microservices Configuration

```env
# AI Service
AI_SERVICE_URL=http://localhost:5001
AI_SERVICE_JWT_SECRET=ai-service-secret

# Worker Service
WORKER_SERVICE_URL=http://localhost:5002
WORKER_SERVICE_JWT_SECRET=worker-service-secret
```

### Cache & Session Storage

```env
# Redis (optional - uses memory store if not configured)
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=your-redis-password
REDIS_DB=0
```

### Rate Limiting

```env
# Global rate limit window (milliseconds)
RATE_LIMIT_WINDOW_MS=900000  # 15 minutes

# Global rate limit max requests
RATE_LIMIT_MAX_REQUESTS=1000

# Auth rate limit
AUTH_RATE_LIMIT_MAX=5
AUTH_RATE_LIMIT_WINDOW_MS=900000
```

### Logging & Monitoring

```env
# Log level (debug, info, warn, error)
LOG_LEVEL=info

# Log format (json, text)
LOG_FORMAT=json

# Sentry error tracking (optional)
SENTRY_DSN=your-sentry-dsn-url
```

### Feature Flags

```env
# Enable/disable specific features
FEATURE_NINJA_MODE=true
FEATURE_BACKDOOR_MODE=true
FEATURE_ROAM_MODE=true
FEATURE_GAMIFICATION=true
FEATURE_NOTIFICATIONS=true
FEATURE_AI_WINGMAN=true
```

### Testing Configuration

```env
# Test mode (disables some validations for testing)
TEST_MODE=false

# Mock external services for testing
MOCK_EXTERNAL_SERVICES=false

# Auto-seed database with test data
AUTO_SEED_DB=false
```

### Development Only (Never Use in Production)

```env
# Debug mode for request/response logging
DEBUG=false
DEBUG_REQUESTS=false
DEBUG_RESPONSES=false

# Skip encryption for easier debugging (SECURITY RISK!)
SKIP_ENCRYPTION=false
```

---

## Security Best Practices

### 1. Key Generation

```bash
# Generate secure random keys:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Or use OpenSSL:
openssl rand -hex 32
```

### 2. Environment File Management

```bash
# Create .env from template
cp .env.example .env

# Verify .env is in .gitignore
cat .gitignore | grep "^.env"

# Make .env readable by user only
chmod 600 .env
```

### 3. Key Rotation

- Rotate JWT secrets every 6 months
- Rotate API keys every 3 months
- Rotate database passwords every 6 months
- Update encryption keys after format changes

### 4. Different Keys Per Environment

```
Development:   .env.development (local machine only)
Staging:       .env.staging (AWS/Azure Secrets Manager)
Production:    .env.production (AWS/Azure Secrets Manager)
```

### 5. Production Secret Management

Use managed secret services:

- **AWS**: AWS Secrets Manager or Systems Manager Parameter Store
- **Azure**: Azure Key Vault
- **Google**: Google Secret Manager
- **HashiCorp**: Vault

### 6. Never Log Secrets

```typescript
// ❌ WRONG
console.log('JWT_SECRET:', process.env.JWT_SECRET);

// ✅ CORRECT
console.log('JWT_SECRET configured:', !!process.env.JWT_SECRET);
```

---

## Configuration by Environment

### Development (.env.development)

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/dating-app
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5000,http://10.241.117.53:8080
JWT_SECRET=dev-secret-key-change-this
DEBUG=true
```

### Staging (.env.staging)

```env
NODE_ENV=staging
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@staging.mongodb.net/dating-app
ALLOWED_ORIGINS=https://staging.app.com,https://api.staging.app.com
JWT_SECRET=[from Secrets Manager]
SENTRY_DSN=[from Secrets Manager]
```

### Production (.env.production)

```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@prod.mongodb.net/dating-app
ALLOWED_ORIGINS=https://app.com,https://api.app.com
JWT_SECRET=[from Key Vault]
SENTRY_DSN=[from Key Vault]
LOG_LEVEL=warn
```

---

## Verification Checklist

Use this checklist to verify your environment configuration:

### Before Starting Application

- [ ] `.env` file created with all required variables
- [ ] `.env` file is in `.gitignore`
- [ ] No hardcoded secrets in source code
- [ ] All JWT secrets are long random strings (32+ characters)
- [ ] Database connection string is valid
- [ ] All API keys are valid and not rotated

### Before Deployment

- [ ] All environment variables for target environment set
- [ ] Secrets stored in managed secret service (not in .env file)
- [ ] Database credentials are strong and unique
- [ ] Encryption keys are backed up securely
- [ ] Log level is set to appropriate level for environment
- [ ] Error tracking (Sentry) is configured for production

### After Deployment

- [ ] Application starts without error
- [ ] All services can reach each other
- [ ] Database connection is successful
- [ ] External services (email, SMS) are working
- [ ] Logs are being collected properly
- [ ] Alerts are configured for errors

---

## Troubleshooting

### "Cannot find module" or "undefined" errors

Check that required environment variables are set:

```bash
# Linux/macOS
env | grep JWT_SECRET

# Windows PowerShell
Get-ChildItem env:JWT_SECRET
```

### "Invalid API key" errors

Verify the API key is correct:

```typescript
console.log('Key length:', process.env.CLOUDINARY_API_KEY?.length);
console.log('Key start:', process.env.CLOUDINARY_API_KEY?.substring(0, 5));
```

### Database connection failures

Check MongoDB connection string:

```bash
# Test MongoDB connection
node -e "
const mongoose = require('mongoose');
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected'))
  .catch(e => console.log('Error:', e.message));
"
```

### CORS errors

Verify allowed origins configuration:

```bash
echo $ALLOWED_ORIGINS  # Linux/macOS
$env:ALLOWED_ORIGINS  # Windows
```

---

## Reference Table

| Variable | Required | Example | Purpose |
|----------|----------|---------|---------|
| NODE_ENV | Yes | development | Environment identifier |
| PORT | Yes | 5000 | Server port |
| MONGODB_URI | Yes | mongodb://localhost/db | Database URL |
| JWT_SECRET | Yes | [random32chars] | Authentication |
| BCRYPT_SALT_ROUNDS | No | 10 | Password hashing |
| ALLOWED_ORIGINS | No | http://localhost | CORS |
| MESSAGE_ENCRYPTION_KEY | Yes | [random32chars] | Message encryption |
| REDIS_URL | No | redis://localhost | Cache (optional) |
| SENDGRID_API_KEY | No | SG... | Email service |
| TWILIO_ACCOUNT_SID | No | ACxx... | SMS service |

---

## Next Steps

1. Copy `.env.example` to `.env`
2. Fill in all required variables
3. Verify file permissions: `chmod 600 .env`
4. Test configuration: `node verify-config.js`
5. Never commit `.env` to version control

---

**Last Updated**: 2024  
**Status**: Complete  
**Security Level**: Production-Ready
