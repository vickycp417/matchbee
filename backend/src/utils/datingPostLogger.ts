// Dating Posts Service Logging Configuration
// Use this to control logging levels for debugging

export interface LoggingConfig {
    enabled: boolean;
    level: 'debug' | 'info' | 'warn' | 'error';
    includeTimestamp: boolean;
    includeUserId: boolean;
    services: {
        createPost: boolean;
        approvePost: boolean;
        getFeed: boolean;
        toggleLike: boolean;
        addComment: boolean;
        getUserPosts: boolean;
        getMatchedPartners: boolean;
        rewardsCalculation: boolean;
        badgeSystem: boolean;
        mediaUpload: boolean;
    };
}

// Default configuration - can be overridden via environment variables
export const DEFAULT_LOGGING_CONFIG: LoggingConfig = {
    enabled: process.env.NODE_ENV !== 'production',
    level: (process.env.LOG_LEVEL as any) || 'debug',
    includeTimestamp: true,
    includeUserId: true,
    services: {
        createPost: true,
        approvePost: true,
        getFeed: true,
        toggleLike: true,
        addComment: true,
        getUserPosts: true,
        getMatchedPartners: true,
        rewardsCalculation: true,
        badgeSystem: true,
        mediaUpload: true
    }
};

// Custom logger for dating posts service
export class DatingPostLogger {
    private config: LoggingConfig;

    constructor(config: LoggingConfig = DEFAULT_LOGGING_CONFIG) {
        this.config = config;
    }

    private formatMessage(service: string, message: string, userId?: string): string {
        let formatted = `[${service}]`;
        
        if (this.config.includeTimestamp) {
            formatted = `${new Date().toISOString()} ${formatted}`;
        }
        
        if (this.config.includeUserId && userId) {
            formatted = `${formatted} [User:${userId}]`;
        }
        
        return `${formatted} ${message}`;
    }

    debug(service: keyof LoggingConfig['services'], message: string, userId?: string): void {
        if (this.config.enabled && this.config.services[service] && this.config.level === 'debug') {
            console.log(this.formatMessage(service, message, userId));
        }
    }

    info(service: keyof LoggingConfig['services'], message: string, userId?: string): void {
        if (this.config.enabled && this.config.services[service] && ['debug', 'info'].includes(this.config.level)) {
            console.info(this.formatMessage(service, message, userId));
        }
    }

    warn(service: keyof LoggingConfig['services'], message: string, userId?: string): void {
        if (this.config.enabled && this.config.services[service] && ['debug', 'info', 'warn'].includes(this.config.level)) {
            console.warn(this.formatMessage(service, message, userId));
        }
    }

    error(service: keyof LoggingConfig['services'], message: string, error?: any, userId?: string): void {
        if (this.config.enabled && this.config.services[service]) {
            console.error(this.formatMessage(service, message, userId));
            if (error) {
                console.error('Error details:', error);
            }
        }
    }

    // Convenience method for performance timing
    time(label: string): void {
        if (this.config.enabled) {
            console.time(`[DatingPosts] ${label}`);
        }
    }

    timeEnd(label: string): void {
        if (this.config.enabled) {
            console.timeEnd(`[DatingPosts] ${label}`);
        }
    }

    // Log structured data for analytics
    analytics(event: string, data: any, userId?: string): void {
        if (this.config.enabled) {
            const analyticsData = {
                timestamp: new Date().toISOString(),
                event,
                userId,
                data
            };
            console.log(`[ANALYTICS] ${JSON.stringify(analyticsData)}`);
        }
    }
}

// Singleton instance for the dating posts service
export const datingPostLogger = new DatingPostLogger();

// Environment-specific configurations
export const PRODUCTION_CONFIG: LoggingConfig = {
    ...DEFAULT_LOGGING_CONFIG,
    enabled: true,
    level: 'error',
    services: {
        ...DEFAULT_LOGGING_CONFIG.services,
        // Disable verbose logging in production
        createPost: false,
        getFeed: false,
        toggleLike: false,
        addComment: false,
        getUserPosts: false,
        getMatchedPartners: false,
        // Keep important logs
        approvePost: true,
        rewardsCalculation: true,
        badgeSystem: true,
        mediaUpload: true
    }
};

export const DEVELOPMENT_CONFIG: LoggingConfig = {
    ...DEFAULT_LOGGING_CONFIG,
    level: 'debug',
    services: {
        // Enable all logging in development
        createPost: true,
        approvePost: true,
        getFeed: true,
        toggleLike: true,
        addComment: true,
        getUserPosts: true,
        getMatchedPartners: true,
        rewardsCalculation: true,
        badgeSystem: true,
        mediaUpload: true
    }
};

// Usage examples:
/*
// In your service functions:
import { datingPostLogger } from './datingPostLogger';

export async function createDatingPostService(...) {
    datingPostLogger.time('createPost');
    datingPostLogger.info('createPost', 'Starting post creation', userId);
    
    try {
        // ... your code
        datingPostLogger.analytics('post_created', {
            postId: post._id,
            mediaCount: mediaFiles.length,
            hashtags: hashtags.length
        }, userId);
    } catch (error) {
        datingPostLogger.error('createPost', 'Failed to create post', error, userId);
        throw error;
    } finally {
        datingPostLogger.timeEnd('createPost');
    }
}

// Environment setup:
// Development: Use DEVELOPMENT_CONFIG
// Production: Use PRODUCTION_CONFIG
// Custom: Override via environment variables
*/