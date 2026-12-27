import { ObjectId, Db, Collection } from 'mongodb';
import mongoose from 'mongoose';
import { getDatabase } from '../../../../config/database';

export interface FilterConfiguration {
  _id?: ObjectId;
  name: string;
  version: string;
  active: boolean;
  patterns: {
    intent: IntentPattern[];
    contact: ContactPattern[];
    obfuscation: ObfuscationPattern[];
  };
  riskScoring: {
    patternWeight: number; // 0-1, typically 0.7
    mlWeight: number; // 0-1, typically 0.3
    thresholds: {
      monitor: number; // 20
      warn: number; // 40
      block: number; // 60
      flag: number; // 80
    };
  };
  performance: {
    tier1TimeoutMs: number; // 10
    tier2TimeoutMs: number; // 50
    tier3TimeoutMs: number; // 200
    cacheExpiryHours: number; // 24
  };
  abTesting?: {
    enabled: boolean;
    testName: string;
    trafficSplit: number; // 0-100 percentage
    controlConfig: string; // reference to control configuration
  };
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
}

export interface IntentPattern {
  id: string;
  pattern: string;
  category: 'REQUEST_CONTACT' | 'OFFER_CONTACT' | 'PLATFORM_SWITCH';
  confidence: number;
  enabled: boolean;
  description: string;
}

export interface ContactPattern {
  id: string;
  type: 'phone' | 'email' | 'social' | 'obfuscated';
  pattern: string;
  confidence: number;
  enabled: boolean;
  description: string;
}

export interface ObfuscationPattern {
  id: string;
  pattern: string;
  obfuscationLevel: 'low' | 'medium' | 'high';
  confidence: number;
  enabled: boolean;
  description: string;
}

export interface ABTestResult {
  testName: string;
  configA: string;
  configB: string;
  metrics: {
    totalMessages: number;
    blockedMessages: number;
    falsePositives: number;
    falseNegatives: number;
    averageProcessingTime: number;
    userComplaints: number;
  };
  startDate: Date;
  endDate?: Date;
  winner?: 'A' | 'B' | 'INCONCLUSIVE';
}

export class ConfigurationManager {
  private db: Db | null = null;
  private configCollection: Collection<FilterConfiguration> | null = null;
  private abTestCollection: Collection<ABTestResult> | null = null;

  private initializeDatabase(): boolean {
    if (!this.db) {
      try {
        this.db = getDatabase();
        this.configCollection = this.db.collection<FilterConfiguration>('filterConfigurations');
        this.abTestCollection = this.db.collection<ABTestResult>('abTestResults');
        return true;
      } catch (error) {
        console.warn('[ConfigurationManager] Database not ready, will retry later');
        return false;
      }
    }
    return true;
  }
  private activeConfig: FilterConfiguration | null = null;
  private configCache = new Map<string, FilterConfiguration>();

  constructor() {
    this.initializeDefaultConfiguration();
  }

  /**
   * Get the currently active configuration
   */
  async getActiveConfiguration(): Promise<FilterConfiguration> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    if (this.activeConfig) {
      return this.activeConfig;
    }

    const config = await this.configCollection!.findOne({ active: true });
    if (!config) {
      throw new Error('No active configuration found');
    }

    this.activeConfig = config;
    return config;
  }

  /**
   * Create a new configuration
   */
  async createConfiguration(config: Omit<FilterConfiguration, '_id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const newConfig: FilterConfiguration = {
      ...config,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const result = await this.configCollection!.insertOne(newConfig);

    // Cache the new configuration
    this.configCache.set(result.insertedId.toString(), newConfig);

    return result.insertedId.toString();
  }

  /**
   * Update an existing configuration
   */
  async updateConfiguration(configId: string, updates: Partial<FilterConfiguration>): Promise<boolean> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const result = await this.configCollection!.updateOne(
      { _id: new ObjectId(configId) },
      {
        $set: {
          ...updates,
          updatedAt: new Date()
        }
      }
    );

    if (result.modifiedCount > 0) {
      // Clear cache for this configuration
      this.configCache.delete(configId);

      // If this was the active config, clear the active config cache
      if (this.activeConfig && this.activeConfig._id?.toString() === configId) {
        this.activeConfig = null;
      }
    }

    return result.modifiedCount > 0;
  }

  /**
   * Activate a configuration (deactivates all others)
   */
  async activateConfiguration(configId: string): Promise<boolean> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const session = mongoose.connection.getClient().startSession();

    try {
      await session.withTransaction(async () => {
        // Deactivate all configurations
        await this.configCollection!.updateMany(
          {},
          { $set: { active: false, updatedAt: new Date() } },
          { session }
        );

        // Activate the specified configuration
        await this.configCollection!.updateOne(
          { _id: new ObjectId(configId) },
          { $set: { active: true, updatedAt: new Date() } },
          { session }
        );
      });

      // Clear active config cache
      this.activeConfig = null;
      this.configCache.clear();

      return true;
    } catch (error) {
      console.error('Failed to activate configuration:', error);
      return false;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get all configurations
   */
  async getAllConfigurations(): Promise<FilterConfiguration[]> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    return await this.configCollection!.find({}).sort({ createdAt: -1 }).toArray();
  }

  /**
   * Get configuration by ID
   */
  async getConfigurationById(configId: string): Promise<FilterConfiguration | null> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    // Check cache first
    if (this.configCache.has(configId)) {
      return this.configCache.get(configId)!;
    }

    const config = await this.configCollection!.findOne({ _id: new ObjectId(configId) });

    if (config) {
      this.configCache.set(configId, config);
    }

    return config;
  }

  /**
   * Add a new pattern to the active configuration
   */
  async addPattern(
    type: 'intent' | 'contact' | 'obfuscation',
    pattern: IntentPattern | ContactPattern | ObfuscationPattern
  ): Promise<boolean> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const activeConfig = await this.getActiveConfiguration();

    const updatePath = `patterns.${type}`;
    const result = await this.configCollection!.updateOne(
      { _id: activeConfig._id },
      {
        $push: { [updatePath]: pattern },
        $set: { updatedAt: new Date() }
      }
    );

    if (result.modifiedCount > 0) {
      this.activeConfig = null; // Clear cache
    }

    return result.modifiedCount > 0;
  }

  /**
   * Update a pattern in the active configuration
   */
  async updatePattern(
    type: 'intent' | 'contact' | 'obfuscation',
    patternId: string,
    updates: Partial<IntentPattern | ContactPattern | ObfuscationPattern>
  ): Promise<boolean> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const activeConfig = await this.getActiveConfiguration();
    const patterns = activeConfig.patterns[type];
    const patternIndex = patterns.findIndex((p: any) => p.id === patternId);

    if (patternIndex === -1) {
      return false;
    }

    const updatePath = `patterns.${type}.${patternIndex}`;
    const updateFields: any = {};

    Object.keys(updates).forEach(key => {
      updateFields[`${updatePath}.${key}`] = (updates as any)[key];
    });

    updateFields.updatedAt = new Date();

    const result = await this.configCollection!.updateOne(
      { _id: activeConfig._id },
      { $set: updateFields }
    );

    if (result.modifiedCount > 0) {
      this.activeConfig = null; // Clear cache
    }

    return result.modifiedCount > 0;
  }

  /**
   * Remove a pattern from the active configuration
   */
  async removePattern(type: 'intent' | 'contact' | 'obfuscation', patternId: string): Promise<boolean> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const activeConfig = await this.getActiveConfiguration();

    const updatePath = `patterns.${type}`;
    const result = await this.configCollection!.updateOne(
      { _id: activeConfig._id },
      {
        $pull: { [updatePath]: { id: patternId } },
        $set: { updatedAt: new Date() }
      }
    );

    if (result.modifiedCount > 0) {
      this.activeConfig = null; // Clear cache
    }

    return result.modifiedCount > 0;
  }

  /**
   * Start an A/B test between two configurations
   */
  async startABTest(
    testName: string,
    configAId: string,
    configBId: string,
    trafficSplit: number = 50
  ): Promise<boolean> {
    const configA = await this.getConfigurationById(configAId);
    const configB = await this.getConfigurationById(configBId);

    if (!configA || !configB) {
      throw new Error('One or both configurations not found');
    }

    // Update configuration B with A/B test settings
    await this.updateConfiguration(configBId, {
      abTesting: {
        enabled: true,
        testName,
        trafficSplit,
        controlConfig: configAId
      }
    });

    // Create A/B test record
    const abTest: ABTestResult = {
      testName,
      configA: configAId,
      configB: configBId,
      metrics: {
        totalMessages: 0,
        blockedMessages: 0,
        falsePositives: 0,
        falseNegatives: 0,
        averageProcessingTime: 0,
        userComplaints: 0
      },
      startDate: new Date()
    };

    await this.abTestCollection!.insertOne(abTest);
    return true;
  }

  /**
   * End an A/B test and determine winner
   */
  async endABTest(testName: string): Promise<ABTestResult> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const abTest = await this.abTestCollection!.findOne({ testName, endDate: { $exists: false } });

    if (!abTest) {
      throw new Error('Active A/B test not found');
    }

    // Calculate winner based on metrics
    const winner = this.determineABTestWinner(abTest.metrics);

    const result = await this.abTestCollection!.updateOne(
      { testName },
      {
        $set: {
          endDate: new Date(),
          winner
        }
      }
    );

    // Disable A/B testing on configuration B
    await this.updateConfiguration(abTest.configB, {
      abTesting: {
        enabled: false,
        testName: '',
        trafficSplit: 0,
        controlConfig: ''
      }
    });

    return { ...abTest, endDate: new Date(), winner };
  }

  /**
   * Get A/B test results
   */
  async getABTestResults(testName?: string): Promise<ABTestResult[]> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    const query = testName ? { testName } : {};
    return await this.abTestCollection!.find(query).sort({ startDate: -1 }).toArray();
  }

  /**
   * Update A/B test metrics
   */
  async updateABTestMetrics(testName: string, metrics: Partial<ABTestResult['metrics']>): Promise<void> {
    if (!this.initializeDatabase()) {
      throw new Error('Database not ready');
    }

    await this.abTestCollection!.updateOne(
      { testName, endDate: { $exists: false } },
      { $inc: metrics }
    );
  }

  /**
   * Get configuration for A/B testing
   */
  async getConfigurationForUser(userId: string): Promise<FilterConfiguration> {
    const activeConfig = await this.getActiveConfiguration();

    // Check if A/B testing is enabled
    if (activeConfig.abTesting?.enabled) {
      const hash = this.hashUserId(userId);
      const shouldUseTestConfig = hash % 100 < activeConfig.abTesting.trafficSplit;

      if (shouldUseTestConfig) {
        return activeConfig;
      } else {
        const controlConfig = await this.getConfigurationById(activeConfig.abTesting.controlConfig);
        return controlConfig || activeConfig;
      }
    }

    return activeConfig;
  }

  /**
   * Initialize default configuration if none exists
   */
  private async initializeDefaultConfiguration(): Promise<void> {
    if (!this.initializeDatabase()) {
      console.warn('[ConfigurationManager] Database not ready, skipping default configuration initialization');
      return;
    }

    const existingConfig = await this.configCollection!.findOne({ active: true });

    if (!existingConfig) {
      const defaultConfig: Omit<FilterConfiguration, '_id' | 'createdAt' | 'updatedAt'> = {
        name: 'Default Configuration',
        version: '1.0.0',
        active: true,
        patterns: {
          intent: [
            {
              id: 'intent_1',
              pattern: '(?i)\\b(can|may)\\s+(i|we)\\s+(get|have|know)\\s+your\\s+(number|phone|contact|email|insta|instagram|snap|snapchat)',
              category: 'REQUEST_CONTACT',
              confidence: 0.9,
              enabled: true,
              description: 'Direct contact information request'
            },
            {
              id: 'intent_2',
              pattern: '(?i)\\b(give|send|share|dm)\\s+me\\s+your\\s+(number|phone|contact|email|social|account)',
              category: 'REQUEST_CONTACT',
              confidence: 0.85,
              enabled: true,
              description: 'Contact sharing request'
            }
          ],
          contact: [
            {
              id: 'contact_1',
              type: 'phone',
              pattern: '\\b\\d{10,15}\\b',
              confidence: 0.8,
              enabled: true,
              description: 'Basic phone number pattern'
            },
            {
              id: 'contact_2',
              type: 'email',
              pattern: '\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Z|a-z]{2,}\\b',
              confidence: 0.9,
              enabled: true,
              description: 'Email address pattern'
            }
          ],
          obfuscation: [
            {
              id: 'obfuscation_1',
              pattern: '\\b\\d(\\s+\\d){9,14}\\b',
              obfuscationLevel: 'low',
              confidence: 0.7,
              enabled: true,
              description: 'Spaced number obfuscation'
            }
          ]
        },
        riskScoring: {
          patternWeight: 0.7,
          mlWeight: 0.3,
          thresholds: {
            monitor: 20,
            warn: 40,
            block: 60,
            flag: 80
          }
        },
        performance: {
          tier1TimeoutMs: 10,
          tier2TimeoutMs: 50,
          tier3TimeoutMs: 200,
          cacheExpiryHours: 24
        },
        createdBy: 'system'
      };

      await this.createConfiguration(defaultConfig);
    }
  }

  /**
   * Determine A/B test winner based on metrics
   */
  private determineABTestWinner(metrics: ABTestResult['metrics']): 'A' | 'B' | 'INCONCLUSIVE' {
    // Simple winner determination logic
    // In practice, this would use statistical significance testing

    const blockingRate = metrics.blockedMessages / metrics.totalMessages;
    const falsePositiveRate = metrics.falsePositives / metrics.totalMessages;
    const performanceScore = 1000 / metrics.averageProcessingTime; // Higher is better

    // Composite score (lower false positives and better performance are preferred)
    const score = blockingRate * 0.4 - falsePositiveRate * 0.4 + performanceScore * 0.2;

    // This is a simplified example - real implementation would compare against control
    if (score > 0.6) return 'B';
    if (score < 0.4) return 'A';
    return 'INCONCLUSIVE';
  }

  /**
   * Hash user ID for consistent A/B test assignment
   */
  private hashUserId(userId: string): number {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      const char = userId.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }
}

export default ConfigurationManager;