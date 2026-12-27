# Dating App

![Deploy to EC2](https://github.com/yourusername/dating-app/workflows/Deploy%20to%20EC2/badge.svg)

A full-stack dating app with AI-based matching features.

## Deployment

This application is automatically deployed to EC2 using GitHub Actions. See [EC2_DEPLOYMENT_GUIDE.md](EC2_DEPLOYMENT_GUIDE.md) for details.

## Development

### Prerequisites

- Node.js 18+
- MongoDB
- npm or yarn

### Setup

1. Clone the repository
   ```bash
   git clone https://github.com/yourusername/dating-app.git
   cd dating-app
   ```

2. Install dependencies
   ```bash
   npm install
   ```

3. Create a `.env` file based on `.env.example`
   ```bash
   cp .env.example .env
   ```

4. Start the development server
   ```bash
   npm run dev
   ```

### Testing

Run tests with:
```bash
npm test
```

## API Documentation

API endpoints are documented in the `mdfiles` directory.

## License

MIT