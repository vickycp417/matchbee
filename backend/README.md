# MatchBee backend

The supported runtime is the service stack under `services/`, launched by Docker Compose.

## Services

- Core API: port 5000
- AI service: port 5001
- Worker service: port 5002
- MongoDB: host port 27017, bound to localhost
- Redis: host port 6379, bound to localhost

## Local setup

Copy `.env.example` to `.env`, replace the placeholder secrets, then start the stack:

```sh
cp .env.example .env
npm start
```

The root npm scripts wrap Docker Compose. `npm run build` builds the service images. Stop the stack with `npm run compose:down`.

The root `src/` tree is legacy monolith code. New backend work belongs under `services/`.
