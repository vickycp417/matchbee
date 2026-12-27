# Functional Specification Document (FSD)

Project: Dating Application (backend)
Repository: backend / dating-app
Branch: pahse_4

Last updated: 2025-12-20

---

## 1. Project Overview

This repository contains the backend for a full-featured dating application with advanced features including:
- Real-time chat and matching
- AI-assisted recommendations and photo analysis
- Content filtering and moderation with ML-assisted analyzers
- Multi-mode user experiences (Ninja, Roam, Backdoor, etc.)
- Encrypted messaging, secure file storage and PII encryption
- Gamification (quizzes, challenges, rewards)
- Monitoring, alerting and observability for the content filter and security subsystems

Primary technologies:
- Node.js (TypeScript)
- Express.js (REST APIs)
- MongoDB (via Mongoose)
- TensorFlow.js for in-process ML models (optional)
- Redis or in-memory caches (for sessioning / rate limiting)

This FSD documents architecture, modules, data models, APIs, ML components, security, deployment, and developer setup.

---

## 2. Goals and Requirements

High-level goals:
- Provide a scalable backend for matchmaking and messaging.
- Prevent sharing of contact/PII via content filtering and automated moderation.
- Provide robust encryption for sensitive fields and secure file uploads.
- Enable insights and monitoring for system health and content filter performance.
- Support multiple interaction modes and gamification features.

Non-functional requirements:
- Secure by default: E2EE where necessary, server-side encryption for PII.
- Observability: monitoring, alerts, metrics for uptime and content-filter health.
- Maintainability: modular services, clear interfaces, tests for key logic.

---

## 3. High-level Architecture

- HTTP API layer (Express): controllers under `src/controllers/*` and routes under `src/routes/*`.
- Service layer: domain services under `src/services/*` (matching, content filter, gamification, notifications).
- Data layer: Mongoose models contained in `src/models/*`.
- Middleware: authentication, encryption, rate limiting, security middlewares under `src/middleware/*` and `src/middleware/security`.
- ML & Content Filter: pattern detectors and ML analyzers under `src/services/filtering/contentFilter/*`.
- Monitoring & Alerts: Content Filter monitoring services and alerting system under `src/services/filtering/contentFilter/monitoring` and `src/services/security/monitoring`.
- Jobs / Scheduled Tasks: `src/jobs/*`.
- Tests: test files under `src/tests/*` and local-testing scripts under the workspace root/local-testing.

Diagram (simplified):

Client (web/mobile)
  ↕ HTTPS
API Gateway / Express (routes/controllers)
  ↕ Services
Services: Authentication, Matching, ContentFilter, Notifications, Gamification, PhotoAnalytics
  ↕
Data: MongoDB (Mongoose models)

Background: Jobs, Cron tasks, Monitoring, ML training and model storage

---

## 4. File & Module Structure (selected)

Top-level:
- `src/app.ts` — application entrypoint, Express setup.
- `package.json`, `tsconfig.json`, `README.md` — project config.
- `docs/` — documentation (this FSD will be placed here).

Key folders and purpose (representative selection):
- `src/controllers/` — route handlers for top-level features (auth, match, chat, admin).
- `src/routes/` — route definitions that map to controllers.
- `src/services/` — business logic grouped by domain (core, filtering, gamification, ai, security, infrastructure).
  - `filtering/contentFilter/` — content filtering stack: detectors, analyzers, ML, monitoring, utilities.
  - `security/` — encryption, key management, scanning, fraud detection, auditing.
  - `ai/` — recommendation engines, photo scoring, discovery engines.
  - `infrastructure/` — storage, cache, socket services.
- `src/models/` — Mongoose model schemas for Users, Chats, Matches, Security artifacts, etc.
- `src/middleware/` — auth, validation, encryption middleware and security layers (rate-limiting, scanning).
- `src/jobs/` — scheduled background tasks.
- `src/scripts/` — operational scripts (migrations, data fixes, backups).

Important content-filter files:
- `src/services/filtering/contentFilter/detectors/EnhancedPatternDetector.ts` — main regex-based detectors.
- `src/services/filtering/contentFilter/ml/MLAnalyzer.ts` — ML analyzer for conversation features, model save/load.
- `src/services/filtering/contentFilter/monitoring/*` — RealTimeMonitor, MonitoringService, AlertingSystem.
- `src/services/filtering/contentFilter/ContentFilterService.ts` — orchestrates detection, ML tiers, and fallback logic.

Security & encryption files:
- `src/middleware/security/apiEncryptionMiddleware.ts` — API-level encryption middleware.
- `src/services/security/encryption/*` — key exchange, field encryption, profile/points encryption.
- `src/services/security/fileEncryption/*` — secure file storage & retrieval.

Tests and helpers:
- `src/tests/security/*` — encryption and monitoring tests.
- `local-testing/` — helper scripts for manual integration/local runs.

---

## 5. Data Models (Representative)

A subset of models (fields simplified):

- `User` (`src/models/User.ts`)
  - _id, email, phone, name, profile, preferences, modes, encryptedFields, createdAt

- `Chat` / `NinjaChat` / `RoamChat`
  - messages: [{userId, message, timestamp, metadata}], participants, mode, createdAt

- `Match`
  - userA, userB, status, metadata, matchScore

- `FilteredMessage` / `FilterLog`
  - messageId, userId, originalMessage (encrypted), patternsDetected, riskScore, actionTaken, timestamp

- `SecurityCertificate`, `AuditLog`, `TransactionHistory` — records for security monitoring and audits

- ML/Training models and training data in `src/services/filtering/contentFilter/ml/models` and `data`

---

## 6. APIs (Representative)

Route patterns (see `src/routes/*`):
- Auth: `/api/auth/*` — login, register, OTP
- User: `/api/user/*` — profile, preferences, uploads
- Chat: `/api/chat/*` — send message, retrieve timeline, ninja endpoints
- Content Filter: `/api/filter/*` — admin endpoints to inspect filter logs, training endpoints
- Notifications: `/api/notifications/*` — push triggers, engagement
- Admin: `/api/admin/*` — monitoring dashboards, filter configuration

Example: POST /api/chat/send
- Body: { fromUserId, toUserId, message, timestamp }
- Flow: middleware -> ContentFilterService.analyzeMessage() -> ChatService.persist() -> Notification trigger

Admin endpoints for content filter:
- GET /api/admin/filter/logs?start=&end=&severity=
- POST /api/admin/filter/retrain — trigger training pipeline with new labeled data

---

## 7. Content Filtering Stack

Overview:
- PatternDetectors: fast regex and heuristic detectors (emails, phones, social handles, obfuscation).
- Tiered Analyzers: rule-based fallback + ML tier (TierAnalyzer, MLAnalyzer) that computes conversation features and predicts risk.
- Training pipeline: `TrainingDataManager` gathers labeled examples; `MLAnalyzer` can train and save models to `ml/models`.
- Monitoring + Alerting: RealTimeMonitor collects metrics and AlertingSystem triggers notifications when thresholds exceeded.

Key behavior:
- Messages go through lightweight detectors first; if uncertain or high-risk → escalate to ML tier.
- Fallbacks exist for performance/timeouts (rule-based analysis in PerformanceHandler).
- Training and save/load with versioning supported by `MLAnalyzer.saveModel(version)` and `loadModel(version)`.

---

## 8. ML & Model Management

- MLAnalyzer (TensorFlow.js): implements an 11-feature input model (11 → 64 → 32 → 16 → 1) and supports training, validation, saving and loading models with version directories.
- Training: `trainModel(trainingData)` uses an 80/20 train/validation split and targets >=85% validation accuracy.
- Model storage: `src/services/filtering/contentFilter/ml/models/model-<version>/model.json + weights` and `metadata.json`.
- For production, consider using a dedicated model serving approach (TF Serving, TorchServe) and perform training offline in Python.

---

## 9. Security & Encryption

- API encryption middleware (`apiEncryptionMiddleware`) validates headers, decrypts/encrypts payloads, and enforces field-level encryption when needed.
- Key management services: key generation, rotation, backups (scripts under `src/scripts/security/keyBackup.ts`).
- File encryption: files uploaded via `fileUploadService` can be stored encrypted using `fileEncryptionService`.
- Fraud and rate-limiting services: IP blocking, behavioral analysis, rate-limit middleware.
- Audit logging: critical security events are stored in `AuditLog` and `TransactionHistory` models.

---

## 10. Observability & Monitoring

- Monitoring services for content filter track metrics like messages/sec, blocked rate, average processing time, risk score distributions.
- AlertingSystem sends notifications via configured channels (email, webhook) when thresholds breach.
- Logs: structured logs and integration with `winston`.

---

## 11. Developer Setup & Run

Prerequisites:
- Node.js 20+ (or matching your `engines` policy)
- npm or yarn
- MongoDB running locally or configured via env
- Optional: Redis for caching and rate-limiting

Quick start (dev):
```powershell
cd dating-app
npm install
# Configure .env (see src/config/env.ts and .env.example if present)
npm run dev
```

Run pattern-only tests (no DB):
```powershell
npx ts-node --transpile-only test-content-filter-patterns-only.ts
```

Run full (requires DB):
```powershell
npm run start
# or: npx ts-node src/app.ts
```

Build:
```powershell
npm run build
node dist/app.js
```

---

## 12. CI, Tests and Quality

- Tests: Jest-based tests exist under `src/tests` for key security and content filter components.
- Linting/Formatting: project likely uses standard tools (add ESLint/Prettier config if missing).

---

## 13. Deployment & Scaling

- Containerize with Docker (Dockerfile present).
- Use Kubernetes or ECS for horizontal scaling; ensure stateful services (MongoDB) are managed separately.
- For ML inference at scale, use model servers (TF Serving) or managed inference (SageMaker, GCP AI Platform).
- Use a managed logging/monitoring system (ELK, Datadog, Prometheus + Grafana).

---

## 14. Known Issues & Notes

- `MLAnalyzer` has been changed to lazy-load TF in order to reduce VS Code indexing delays; ensure `@tensorflow/tfjs-node` is installed for production Node performance.
- Some integration tests or live-test scripts will attempt DB access — they need DB available or mocked.

---

## 15. Recommended Next Steps

- Add a CONTRIBUTING.md with developer setup and common gotchas (TF native deps, env variables).
- Add an npm script for the pattern-only test: `"test:patterns": "ts-node --transpile-only test-content-filter-patterns-only.ts"`.
- Consider moving heavy model files out of repo roots (or add to `.gitignore`) and use a model registry or cloud storage.
- Add testcontainers-based integration tests for DB-dependent flows to allow CI to run full test suites.

---

## 16. Contact & Ownership

- Repo owner: MatchGPT (branch: pahse_4)
- Primary backend contacts: (add team emails / slack channels)

---

Appendix: quick reference to important files
- `src/services/filtering/contentFilter/ml/MLAnalyzer.ts`
- `src/services/filtering/contentFilter/detectors/EnhancedPatternDetector.ts`
- `src/services/filtering/contentFilter/ContentFilterService.ts`
- `src/middleware/security/apiEncryptionMiddleware.ts`
- `src/app.ts`


End of FSD
