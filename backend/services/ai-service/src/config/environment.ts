import dotenv from 'dotenv';

dotenv.config();

interface EnvironmentConfig {
  port: number;
  nodeEnv: string;
  mongodbUri: string;
  serviceJwtSecret: string;
  cacheTtl: number;
  faceModelsPath: string;
  faceModelsUri: string;
}

const validateEnvironment = (): EnvironmentConfig => {
  const requiredVars = [
    'MONGODB_URI',
    'SERVICE_JWT_SECRET'
  ];

  const missing = requiredVars.filter(v => !process.env[v]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  return {
    port: Number(process.env.PORT) || 5001,
    nodeEnv: process.env.NODE_ENV || 'development',
    mongodbUri: process.env.MONGODB_URI as string,
    serviceJwtSecret: process.env.SERVICE_JWT_SECRET as string,
    cacheTtl: Number(process.env.CACHE_TTL) || 300, // 5 minutes default
    faceModelsPath: process.env.FACE_MODELS_PATH || './models',
    faceModelsUri: process.env.FACE_MODELS_URI || 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/',
  };
};

export const config = validateEnvironment();
export default config;
