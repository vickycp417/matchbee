import mongoose from 'mongoose';
import { Db } from 'mongodb';
import config from './environment';

export const connectDB = async (): Promise<void> => {
  try {
    const options = {
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 30000,
      maxPoolSize: 10,
      retryWrites: true,
      retryReads: true
    };

    await mongoose.connect(config.mongodbUri, options);
    console.log('[Worker Service] MongoDB connected successfully');

    mongoose.connection.on('error', (error) => {
      console.error('[Worker Service] MongoDB connection error:', error);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('[Worker Service] MongoDB disconnected. Attempting to reconnect...');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('[Worker Service] MongoDB reconnected successfully');
    });
  } catch (error) {
    console.error('[Worker Service] MongoDB connection error:', error);
    console.error('[Worker Service] Retrying connection in 5 seconds...');

    setTimeout(() => {
      connectDB();
    }, 5000);
  }
};

export const getDatabase = (): Db => {
  if (!mongoose.connection.db) {
    throw new Error('Database not connected. Call connectDB() first.');
  }
  return mongoose.connection.db;
};

export default connectDB;
