import mongoose from 'mongoose';
import { Db } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI;

export const connectDB = async (): Promise<void> => {
    try {
        if (!MONGODB_URI) {
            throw new Error('MONGODB_URI environment variable is not defined');
        }
        
        // Enhanced connection options for better reliability
        const options = {
            serverSelectionTimeoutMS: 30000, // 30 seconds
            socketTimeoutMS: 45000, // 45 seconds
            connectTimeoutMS: 30000, // 30 seconds
            maxPoolSize: 10,
            retryWrites: true,
            retryReads: true
        };
        
        await mongoose.connect(MONGODB_URI, options);
        console.log('MongoDB connected successfully');
        
        // Handle connection events
        mongoose.connection.on('error', (error) => {
            console.error('MongoDB connection error:', error);
        });
        
        mongoose.connection.on('disconnected', () => {
            console.log('MongoDB disconnected. Attempting to reconnect...');
        });
        
        mongoose.connection.on('reconnected', () => {
            console.log('MongoDB reconnected successfully');
        });
        
    } catch (error) {
        console.error('MongoDB connection error:', error);
        console.error('Retrying connection in 5 seconds...');
        
        // Retry connection after 5 seconds instead of exiting
        setTimeout(() => {
            connectDB();
        }, 5000);
    }
};

/**
 * Get the native MongoDB database instance
 * This provides access to MongoDB native driver operations
 */
export const getDatabase = (): Db => {
    if (!mongoose.connection.db) {
        throw new Error('Database not connected. Call connectDB() first.');
    }
    return mongoose.connection.db;
};

export default connectDB;