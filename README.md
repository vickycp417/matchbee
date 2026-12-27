# MatchBee

MatchBee contains the Flutter client and its backend in one repository.

## Projects

- `frontend/` — Flutter mobile and web client.
- `backend/` — TypeScript backend and service definitions.

## Run locally

For the Flutter client, install Flutter dependencies and start the app from `frontend/`:

```sh
cd frontend
flutter pub get
flutter run
```

For the backend, copy `backend/.env.example` to `backend/.env`, fill in the required local settings, then start its Docker Compose stack:

```sh
cd backend
cp .env.example .env
npm start
```

Keep credentials in local `.env` files; do not commit them.
