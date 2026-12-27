import { IGamificationService } from './interfaces';

/**
 * Base class for all gamification services
 * Provides common functionality and dependency injection patterns
 */
export abstract class BaseGamificationService implements IGamificationService {
  protected isInitialized: boolean = false;
  protected serviceName: string;

  constructor(serviceName: string) {
    this.serviceName = serviceName;
  }

  /**
   * Initialize the service
   * Override in child classes for specific initialization logic
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      await this.onInitialize();
      this.isInitialized = true;
      console.log(`${this.serviceName} initialized successfully`);
    } catch (error) {
      console.error(`Failed to initialize ${this.serviceName}:`, error);
      throw error;
    }
  }

  /**
   * Cleanup service resources
   * Override in child classes for specific cleanup logic
   */
  async cleanup(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    try {
      await this.onCleanup();
      this.isInitialized = false;
      console.log(`${this.serviceName} cleaned up successfully`);
    } catch (error) {
      console.error(`Failed to cleanup ${this.serviceName}:`, error);
      throw error;
    }
  }

  /**
   * Health check for the service
   * Override in child classes for specific health check logic
   */
  async healthCheck(): Promise<boolean> {
    try {
      if (!this.isInitialized) {
        return false;
      }

      return await this.onHealthCheck();
    } catch (error) {
      console.error(`Health check failed for ${this.serviceName}:`, error);
      return false;
    }
  }

  /**
   * Check if service is initialized
   */
  protected ensureInitialized(): void {
    if (!this.isInitialized) {
      throw new Error(`${this.serviceName} is not initialized. Call initialize() first.`);
    }
  }

  /**
   * Override in child classes for specific initialization logic
   */
  protected async onInitialize(): Promise<void> {
    // Default implementation - no-op
  }

  /**
   * Override in child classes for specific cleanup logic
   */
  protected async onCleanup(): Promise<void> {
    // Default implementation - no-op
  }

  /**
   * Override in child classes for specific health check logic
   */
  protected async onHealthCheck(): Promise<boolean> {
    // Default implementation - service is healthy if initialized
    return this.isInitialized;
  }

  /**
   * Log service activity with consistent formatting
   */
  protected log(level: 'info' | 'warn' | 'error', message: string, data?: any): void {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${this.serviceName}] ${message}`;
    
    switch (level) {
      case 'info':
        console.log(logMessage, data || '');
        break;
      case 'warn':
        console.warn(logMessage, data || '');
        break;
      case 'error':
        console.error(logMessage, data || '');
        break;
    }
  }

  /**
   * Handle service errors with consistent error handling
   */
  protected handleError(error: any, context: string): Error {
    const errorMessage = `${this.serviceName} error in ${context}: ${error.message || error}`;
    this.log('error', errorMessage, error);
    
    if (error instanceof Error) {
      error.message = errorMessage;
      return error;
    }
    
    return new Error(errorMessage);
  }

  /**
   * Validate required parameters
   */
  protected validateRequired(params: Record<string, any>, requiredFields: string[]): void {
    const missing = requiredFields.filter(field => 
      params[field] === undefined || params[field] === null || params[field] === ''
    );

    if (missing.length > 0) {
      throw new Error(`Missing required parameters: ${missing.join(', ')}`);
    }
  }

  /**
   * Safe async operation with error handling
   */
  protected async safeAsync<T>(
    operation: () => Promise<T>, 
    context: string, 
    defaultValue?: T
  ): Promise<T | undefined> {
    try {
      return await operation();
    } catch (error) {
      this.handleError(error, context);
      return defaultValue;
    }
  }
}

/**
 * Service registry for dependency injection
 */
export class GamificationServiceRegistry {
  private static instance: GamificationServiceRegistry;
  private services: Map<string, BaseGamificationService> = new Map();

  private constructor() {}

  static getInstance(): GamificationServiceRegistry {
    if (!GamificationServiceRegistry.instance) {
      GamificationServiceRegistry.instance = new GamificationServiceRegistry();
    }
    return GamificationServiceRegistry.instance;
  }

  /**
   * Register a service
   */
  register<T extends BaseGamificationService>(name: string, service: T): void {
    this.services.set(name, service);
  }

  /**
   * Get a registered service
   */
  get<T extends BaseGamificationService>(name: string): T {
    const service = this.services.get(name);
    if (!service) {
      throw new Error(`Service '${name}' not found in registry`);
    }
    return service as T;
  }

  /**
   * Check if a service is registered
   */
  has(name: string): boolean {
    return this.services.has(name);
  }

  /**
   * Initialize all registered services
   */
  async initializeAll(): Promise<void> {
    const initPromises = Array.from(this.services.values()).map(service => 
      service.initialize()
    );
    
    await Promise.all(initPromises);
  }

  /**
   * Cleanup all registered services
   */
  async cleanupAll(): Promise<void> {
    const cleanupPromises = Array.from(this.services.values()).map(service => 
      service.cleanup()
    );
    
    await Promise.all(cleanupPromises);
  }

  /**
   * Health check for all services
   */
  async healthCheckAll(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};
    
    for (const [name, service] of this.services) {
      results[name] = await service.healthCheck();
    }
    
    return results;
  }
}

/**
 * Decorator for service dependency injection
 */
export function InjectService(serviceName: string) {
  return function (target: any, propertyKey: string) {
    Object.defineProperty(target, propertyKey, {
      get: function () {
        return GamificationServiceRegistry.getInstance().get(serviceName);
      },
      enumerable: true,
      configurable: true
    });
  };
}