# MatchBee technical review

Reviewed on 2026-12-28. The Docker Compose service stack is the active backend. The root `src/` monolith remains legacy until its features are migrated and the service stack is buildable.

## Current state

- The Flutter client had a private LAN API address, verbose request logging enabled, incompatible Material theme types, and several safe analyzer fixes. The API host is now configurable, verbose logging is opt-in, and `flutter analyze` reports no errors or warnings (nine info-level naming suggestions remain).
- The Core API was missing eleven domain models. Models were reconstructed from current route and service usage, with permissive schemas to avoid dropping legacy fields. Its TypeScript build now passes. Chat has a deterministic contact privacy check, but the route remains disabled because this does not cover harassment, threats, scams, or broader abuse moderation.
- The AI service had no model directory, returned an empty recommendation list, and used a Mongo cache model that did not exist. Redis now backs the recommendation cache, with a bounded process-local fallback; recommendation generation queries active Mongo users, excludes prior swipes, applies request filters, and ranks candidates with the existing scoring engine. Minimal `User`, `Match`, and preference-profile schemas were reconstructed from the code paths that use them.
- Docker Compose now passes `MONGODB_URI` to the services and connects the AI service to Redis. The MongoDB and Redis host ports bind to loopback for local development.
- The AI service compiles successfully. Its dependency audit still reports two critical, one high, and two low advisories, chiefly through the current Mongoose/MongoDB driver and `face-api.js` dependency chain. Resolving those requires planned major-version or library changes; applying `npm audit fix --force` would make breaking changes.

## Data platform recommendation

Keep MongoDB as the live domain store while the current backend and Flutter APIs depend on Mongoose. Add PostgreSQL with pgvector as a separate service for profile embeddings and semantic retrieval, keyed by Mongo user IDs. This provides a staged path to vector matching without an immediate domain-data migration. Do not dual-write user or match records until a migration and consistency plan exists.

MongoDB Atlas Vector Search is a viable alternative if the deployment is already on Atlas and avoiding another database is the priority. PostgreSQL with pgvector is the stronger fit for the requested vector work and later relational reporting; the current codebase is not ready for a MongoDB-to-PostgreSQL replacement.

## Next implementation order

1. Restore Core API compilation by aligning chat moderation, wingman, and Cloudinary interfaces; do not enable chat while moderation is still a fail-open stub.
2. Migrate safety and upload behavior from the legacy implementation into the service stack, then remove the legacy runtime and repair deployment automation.
3. Add a versioned profile-embedding pipeline and a PostgreSQL/pgvector repository while MongoDB remains authoritative for domain data.
4. Replace the current face-compatibility heuristic with consent-based, explainable matching signals and explicit model/provider configuration.
5. Upgrade the vulnerable Node dependency chain in controlled major-version steps and resolve the audit findings.

## Verification run

- `frontend`: `flutter analyze` — no errors or warnings; nine info-only naming suggestions.
- `backend/services/ai-service`: `npm run build` — passes.
- `backend/services/core-api`: `npm run build` — passes. The chat route is intentionally still disabled pending broader moderation coverage.
- No test suites were run.
