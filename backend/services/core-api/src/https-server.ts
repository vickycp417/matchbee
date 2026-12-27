#!/usr/bin/env node

/**
 * HTTPS Server Wrapper for Local Development
 * Wraps the Express app with HTTPS support using self-signed certificates
 * Usage: node services/core-api/src/https-server.ts
 */

import https from 'https';
import fs from 'fs';
import path from 'path';
import { app } from './app';
import config from './config/environment';

/**
 * Start HTTPS server
 */
const startHttpsServer = async (): Promise<void> => {
  try {
    // Get certificate paths
    const certDir = path.join(__dirname, '..', '..', '..', 'certs');
    const keyPath = path.join(certDir, 'server.key');
    const certPath = path.join(certDir, 'server.crt');

    // Check if certificates exist
    if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
      console.error('[HTTPS Server] ❌ SSL certificates not found!');
      console.error('[HTTPS Server] Please generate them with: npm run generate:ssl');
      console.error('[HTTPS Server] Location:', certDir);
      process.exit(1);
    }

    // Read certificates
    const privateKey = fs.readFileSync(keyPath, 'utf8');
    const certificate = fs.readFileSync(certPath, 'utf8');

    // Create HTTPS options
    const httpsOptions = {
      key: privateKey,
      cert: certificate,
    };

    // Create HTTPS server
    const server = https.createServer(httpsOptions, app);

    // Start server
    server.listen(config.port, '0.0.0.0', () => {
      console.log(`[HTTPS Server] ✓ Running on https://0.0.0.0:${config.port}`);
      console.log(`[HTTPS Server] ✓ Local: https://localhost:${config.port}`);
      console.log(`[HTTPS Server] ✓ Environment: ${config.nodeEnv}`);
      console.log('[HTTPS Server] ⚠️  WARNING: Using self-signed certificate for local development only');
      console.log('[HTTPS Server] ℹ️  Browsers will show security warnings - this is expected\n');
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('[HTTPS Server] SIGTERM received, shutting down gracefully');
      const { stopEventProcessor } = require('./services/match/eventProcessor');
      stopEventProcessor();
      server.close(() => {
        console.log('[HTTPS Server] Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('[HTTPS Server] SIGINT received, shutting down gracefully');
      const { stopEventProcessor } = require('./services/match/eventProcessor');
      stopEventProcessor();
      server.close(() => {
        console.log('[HTTPS Server] Server closed');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('[HTTPS Server] ❌ Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server if this is the main module
if (require.main === module) {
  startHttpsServer();
}

export { startHttpsServer };
