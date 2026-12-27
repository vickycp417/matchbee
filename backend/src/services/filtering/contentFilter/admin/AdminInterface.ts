import { Request, Response } from 'express';
import ConfigurationManager, { 
  FilterConfiguration, 
  IntentPattern, 
  ContactPattern, 
  ObfuscationPattern 
} from './ConfigurationManager';

export class AdminInterface {
  private configManager: ConfigurationManager;

  constructor() {
    this.configManager = new ConfigurationManager();
  }

  /**
   * Get all configurations
   */
  async getConfigurations(req: Request, res: Response): Promise<void> {
    try {
      const configurations = await this.configManager.getAllConfigurations();
      res.json({
        success: true,
        data: configurations
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch configurations',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get active configuration
   */
  async getActiveConfiguration(req: Request, res: Response): Promise<void> {
    try {
      const config = await this.configManager.getActiveConfiguration();
      res.json({
        success: true,
        data: config
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch active configuration',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Create new configuration
   */
  async createConfiguration(req: Request, res: Response): Promise<void> {
    try {
      const configData = req.body;
      
      // Validate required fields
      if (!configData.name || !configData.version) {
        res.status(400).json({
          success: false,
          error: 'Name and version are required'
        });
        return;
      }

      const configId = await this.configManager.createConfiguration({
        ...configData,
        createdBy: req.user?.id || 'admin'
      });

      res.status(201).json({
        success: true,
        data: { configId },
        message: 'Configuration created successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to create configuration',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Update configuration
   */
  async updateConfiguration(req: Request, res: Response): Promise<void> {
    try {
      const { configId } = req.params;
      const updates = req.body;

      const success = await this.configManager.updateConfiguration(configId, updates);
      
      if (success) {
        res.json({
          success: true,
          message: 'Configuration updated successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'Configuration not found'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to update configuration',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Activate configuration
   */
  async activateConfiguration(req: Request, res: Response): Promise<void> {
    try {
      const { configId } = req.params;
      
      const success = await this.configManager.activateConfiguration(configId);
      
      if (success) {
        res.json({
          success: true,
          message: 'Configuration activated successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to activate configuration'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to activate configuration',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Add pattern to active configuration
   */
  async addPattern(req: Request, res: Response): Promise<void> {
    try {
      const { type } = req.params;
      const patternData = req.body;

      if (!['intent', 'contact', 'obfuscation'].includes(type)) {
        res.status(400).json({
          success: false,
          error: 'Invalid pattern type. Must be intent, contact, or obfuscation'
        });
        return;
      }

      // Validate pattern data
      if (!patternData.id || !patternData.pattern) {
        res.status(400).json({
          success: false,
          error: 'Pattern ID and pattern are required'
        });
        return;
      }

      const success = await this.configManager.addPattern(
        type as 'intent' | 'contact' | 'obfuscation',
        patternData
      );

      if (success) {
        res.status(201).json({
          success: true,
          message: 'Pattern added successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to add pattern'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to add pattern',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Update pattern in active configuration
   */
  async updatePattern(req: Request, res: Response): Promise<void> {
    try {
      const { type, patternId } = req.params;
      const updates = req.body;

      if (!['intent', 'contact', 'obfuscation'].includes(type)) {
        res.status(400).json({
          success: false,
          error: 'Invalid pattern type'
        });
        return;
      }

      const success = await this.configManager.updatePattern(
        type as 'intent' | 'contact' | 'obfuscation',
        patternId,
        updates
      );

      if (success) {
        res.json({
          success: true,
          message: 'Pattern updated successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'Pattern not found'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to update pattern',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Remove pattern from active configuration
   */
  async removePattern(req: Request, res: Response): Promise<void> {
    try {
      const { type, patternId } = req.params;

      if (!['intent', 'contact', 'obfuscation'].includes(type)) {
        res.status(400).json({
          success: false,
          error: 'Invalid pattern type'
        });
        return;
      }

      const success = await this.configManager.removePattern(
        type as 'intent' | 'contact' | 'obfuscation',
        patternId
      );

      if (success) {
        res.json({
          success: true,
          message: 'Pattern removed successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'Pattern not found'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to remove pattern',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Start A/B test
   */
  async startABTest(req: Request, res: Response): Promise<void> {
    try {
      const { testName, configAId, configBId, trafficSplit } = req.body;

      if (!testName || !configAId || !configBId) {
        res.status(400).json({
          success: false,
          error: 'Test name, config A ID, and config B ID are required'
        });
        return;
      }

      const success = await this.configManager.startABTest(
        testName,
        configAId,
        configBId,
        trafficSplit || 50
      );

      if (success) {
        res.status(201).json({
          success: true,
          message: 'A/B test started successfully'
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to start A/B test'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to start A/B test',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * End A/B test
   */
  async endABTest(req: Request, res: Response): Promise<void> {
    try {
      const { testName } = req.params;
      
      const result = await this.configManager.endABTest(testName);
      
      res.json({
        success: true,
        data: result,
        message: 'A/B test ended successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to end A/B test',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get A/B test results
   */
  async getABTestResults(req: Request, res: Response): Promise<void> {
    try {
      const { testName } = req.query;
      
      const results = await this.configManager.getABTestResults(testName as string);
      
      res.json({
        success: true,
        data: results
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to fetch A/B test results',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Test pattern against sample text
   */
  async testPattern(req: Request, res: Response): Promise<void> {
    try {
      const { pattern, sampleText, flags } = req.body;

      if (!pattern || !sampleText) {
        res.status(400).json({
          success: false,
          error: 'Pattern and sample text are required'
        });
        return;
      }

      try {
        const regex = new RegExp(pattern, flags || 'gi');
        const matches = sampleText.match(regex);
        
        res.json({
          success: true,
          data: {
            matches: matches || [],
            matchCount: matches ? matches.length : 0,
            hasMatch: !!matches
          }
        });
      } catch (regexError) {
        res.status(400).json({
          success: false,
          error: 'Invalid regular expression',
          details: regexError instanceof Error ? regexError.message : 'Unknown regex error'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to test pattern',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get configuration statistics
   */
  async getConfigurationStats(req: Request, res: Response): Promise<void> {
    try {
      const { configId } = req.params;
      const config = await this.configManager.getConfigurationById(configId);
      
      if (!config) {
        res.status(404).json({
          success: false,
          error: 'Configuration not found'
        });
        return;
      }

      const stats = {
        totalPatterns: 
          config.patterns.intent.length + 
          config.patterns.contact.length + 
          config.patterns.obfuscation.length,
        enabledPatterns: 
          config.patterns.intent.filter(p => p.enabled).length +
          config.patterns.contact.filter(p => p.enabled).length +
          config.patterns.obfuscation.filter(p => p.enabled).length,
        patternBreakdown: {
          intent: {
            total: config.patterns.intent.length,
            enabled: config.patterns.intent.filter(p => p.enabled).length
          },
          contact: {
            total: config.patterns.contact.length,
            enabled: config.patterns.contact.filter(p => p.enabled).length
          },
          obfuscation: {
            total: config.patterns.obfuscation.length,
            enabled: config.patterns.obfuscation.filter(p => p.enabled).length
          }
        },
        riskThresholds: config.riskScoring.thresholds,
        performanceSettings: config.performance,
        isActive: config.active,
        hasABTesting: !!config.abTesting?.enabled
      };

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to get configuration statistics',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}

export default AdminInterface;