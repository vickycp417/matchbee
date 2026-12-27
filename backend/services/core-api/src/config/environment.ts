import dotenv from 'dotenv';

dotenv.config();

interface EnvironmentConfig {
  port: number;
  nodeEnv: string;
  mongodbUri: string;
  jwtSecret: string;
  serviceJwtSecret: string;
  aiServiceUrl: string;
  workerServiceUrl: string;
}

const validateEnvironment = (): EnvironmentConfig => {
  const requiredVars = [
    'MONGODB_URI',
    'JWT_SECRET',
    'SERVICE_JWT_SECRET',
    'AI_SERVICE_URL',
    'WORKER_SERVICE_URL'
  ];

  const missing = requiredVars.filter(v => !process.env[v]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  return {
    port: Number(process.env.PORT) || 5000,
    nodeEnv: process.env.NODE_ENV || 'development',
    mongodbUri: process.env.MONGODB_URI as string,
    jwtSecret: process.env.JWT_SECRET as string,
    serviceJwtSecret: process.env.SERVICE_JWT_SECRET as string,
    aiServiceUrl: process.env.AI_SERVICE_URL as string,
    workerServiceUrl: process.env.WORKER_SERVICE_URL as string,
  };
};

export const config = validateEnvironment();
export default config;
