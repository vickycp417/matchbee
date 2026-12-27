import mongoose from 'mongoose';
import { TrainingExample, TrainingDataStats, ConversationFeatures, ModelMetadata } from '../interfaces/MLInterfaces';
import { Message, Timeline, ViolationRecord } from '../interfaces/DataInterfaces';
import { MLAnalyzer } from './MLAnalyzer';

/**
 * Training Data Manager for ML model training and data preprocessing
 * Requirements: 11.2, 11.5 - Training data collection and preprocessing pipeline
 */
export class TrainingDataManager {
  private mlAnalyzer: MLAnalyzer;

  constructor() {
    this.mlAnalyzer = new MLAnalyzer();
  }

  /**
   * Collect training data from conversation history and violations
   * Requirements: 11.2 - Use historical conversation data as training examples
   */
  async collectTrainingData(limit: number = 1000): Promise<TrainingExample[]> {
    try {
      console.log(`Collecting training data (limit: ${limit})...`);
      
      // Get conversations with known outcomes (violations and safe conversations)
      const violationData = await this.getViolationTrainingData(Math.floor(limit * 0.6));
      const safeData = await this.getSafeTrainingData(Math.floor(limit * 0.4));
      
      const allData = [...violationData, ...safeData];
      console.log(`Collected ${allData.length} training examples (${violationData.length} violations, ${safeData.length} safe)`);
      
      return this.shuffleArray(allData);
    } catch (error) {
      console.error('Error collecting training data:', error);
      throw error;
    }
  }

  /**
   * Get training data from known violations
   */
  private async getViolationTrainingData(limit: number): Promise<TrainingExample[]> {
    // This would typically query your violations collection
    // For now, we'll create synthetic violation examples
    const violationExamples: TrainingExample[] = [];
    
    // Synthetic high-risk conversation patterns
    const highRiskPatterns = [
      {
        features: {
          messageDuration: 2.5, // 2.5 hours - fast escalation
          messageCount: 15,
          participationBalance: 0.6,
          intentDetected: 1, // Intent detected
          contactShared: 1, // Contact shared
          escalationSpeed: 0.8, // Fast escalation
          obfuscationUsed: 0, // No obfuscation
          timeToFirstIntent: 1.0, // 1 hour to intent
          timeToContactShare: 2.0, // 2 hours to contact share
          messageComplexity: 0.4,
          symbolDensity: 0.1
        },
        riskScore: 85
      },
      {
        features: {
          messageDuration: 0.5, // 30 minutes - very fast
          messageCount: 8,
          participationBalance: 0.5,
          intentDetected: 1,
          contactShared: 1,
          escalationSpeed: 0.95, // Very fast escalation
          obfuscationUsed: 1, // Obfuscation used
          timeToFirstIntent: 0.2, // 12 minutes to intent
          timeToContactShare: 0.5, // 30 minutes to contact share
          messageComplexity: 0.6,
          symbolDensity: 0.3
        },
        riskScore: 95
      },
      {
        features: {
          messageDuration: 4.0, // 4 hours
          messageCount: 25,
          participationBalance: 0.7,
          intentDetected: 1,
          contactShared: 1,
          escalationSpeed: 0.6, // Moderate escalation
          obfuscationUsed: 1, // Obfuscation used
          timeToFirstIntent: 2.0, // 2 hours to intent
          timeToContactShare: 3.5, // 3.5 hours to contact share
          messageComplexity: 0.7,
          symbolDensity: 0.4
        },
        riskScore: 78
      }
    ];

    // Generate variations of high-risk patterns
    for (let i = 0; i < Math.min(limit, 100); i++) {
      const basePattern = highRiskPatterns[i % highRiskPatterns.length];
      const variation = this.createVariation(basePattern.features, 0.2); // 20% variation
      
      violationExamples.push({
        conversationId: `violation_${i}`,
        features: variation,
        label: 1, // Violation
        riskScore: basePattern.riskScore + (Math.random() - 0.5) * 20,
        timestamp: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000), // Last 30 days
        validationSet: Math.random() < 0.2 // 20% for validation
      });
    }

    return violationExamples.slice(0, limit);
  }

  /**
   * Get training data from safe conversations
   */
  private async getSafeTrainingData(limit: number): Promise<TrainingExample[]> {
    const safeExamples: TrainingExample[] = [];
    
    // Synthetic safe conversation patterns
    const safePatterns = [
      {
        features: {
          messageDuration: 12.0, // 12 hours - normal conversation
          messageCount: 45,
          participationBalance: 0.5,
          intentDetected: 0, // No intent
          contactShared: 0, // No contact shared
          escalationSpeed: 0.2, // Slow escalation
          obfuscationUsed: 0, // No obfuscation
          timeToFirstIntent: 168, // No intent (default)
          timeToContactShare: 168, // No contact share (default)
          messageComplexity: 0.3,
          symbolDensity: 0.05
        },
        riskScore: 15
      },
      {
        features: {
          messageDuration: 24.0, // 24 hours - extended conversation
          messageCount: 80,
          participationBalance: 0.6,
          intentDetected: 0,
          contactShared: 0,
          escalationSpeed: 0.1, // Very slow
          obfuscationUsed: 0,
          timeToFirstIntent: 168,
          timeToContactShare: 168,
          messageComplexity: 0.4,
          symbolDensity: 0.08
        },
        riskScore: 8
      },
      {
        features: {
          messageDuration: 6.0, // 6 hours
          messageCount: 20,
          participationBalance: 0.4,
          intentDetected: 0,
          contactShared: 0,
          escalationSpeed: 0.3,
          obfuscationUsed: 0,
          timeToFirstIntent: 168,
          timeToContactShare: 168,
          messageComplexity: 0.2,
          symbolDensity: 0.03
        },
        riskScore: 12
      }
    ];

    // Generate variations of safe patterns
    for (let i = 0; i < Math.min(limit, 100); i++) {
      const basePattern = safePatterns[i % safePatterns.length];
      const variation = this.createVariation(basePattern.features, 0.3); // 30% variation
      
      safeExamples.push({
        conversationId: `safe_${i}`,
        features: variation,
        label: 0, // Safe
        riskScore: basePattern.riskScore + (Math.random() - 0.5) * 10,
        timestamp: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
        validationSet: Math.random() < 0.2
      });
    }

    return safeExamples.slice(0, limit);
  }

  /**
   * Create feature variation for data augmentation
   */
  private createVariation(baseFeatures: ConversationFeatures, variationFactor: number): ConversationFeatures {
    const variation: ConversationFeatures = { ...baseFeatures };
    
    // Add random variation to continuous features
    variation.messageDuration = Math.max(0.1, baseFeatures.messageDuration * (1 + (Math.random() - 0.5) * variationFactor));
    variation.messageCount = Math.max(1, Math.round(baseFeatures.messageCount * (1 + (Math.random() - 0.5) * variationFactor)));
    variation.participationBalance = Math.max(0, Math.min(1, baseFeatures.participationBalance + (Math.random() - 0.5) * variationFactor * 0.5));
    variation.escalationSpeed = Math.max(0, Math.min(1, baseFeatures.escalationSpeed + (Math.random() - 0.5) * variationFactor * 0.3));
    variation.messageComplexity = Math.max(0, Math.min(1, baseFeatures.messageComplexity + (Math.random() - 0.5) * variationFactor * 0.2));
    variation.symbolDensity = Math.max(0, Math.min(1, baseFeatures.symbolDensity + (Math.random() - 0.5) * variationFactor * 0.1));
    
    // Time features with variation
    if (baseFeatures.timeToFirstIntent < 168) {
      variation.timeToFirstIntent = Math.max(0.1, baseFeatures.timeToFirstIntent * (1 + (Math.random() - 0.5) * variationFactor));
    }
    if (baseFeatures.timeToContactShare < 168) {
      variation.timeToContactShare = Math.max(0.1, baseFeatures.timeToContactShare * (1 + (Math.random() - 0.5) * variationFactor));
    }
    
    return variation;
  }

  /**
   * Preprocess training data for model training
   * Requirements: 11.2 - Build training data preprocessing pipeline
   */
  async preprocessTrainingData(rawData: TrainingExample[]): Promise<{
    processedData: TrainingExample[];
    stats: TrainingDataStats;
  }> {
    console.log(`Preprocessing ${rawData.length} training examples...`);
    
    // Remove duplicates and invalid data
    const cleanedData = this.cleanTrainingData(rawData);
    
    // Balance the dataset if needed
    const balancedData = this.balanceDataset(cleanedData);
    
    // Normalize features
    const normalizedData = this.normalizeFeatures(balancedData);
    
    // Calculate statistics
    const stats = this.calculateDataStats(normalizedData);
    
    console.log(`Preprocessing complete: ${normalizedData.length} examples ready for training`);
    console.log(`Class balance: ${stats.positiveExamples}/${stats.negativeExamples} (${(stats.classBalance * 100).toFixed(1)}% positive)`);
    
    return {
      processedData: normalizedData,
      stats
    };
  }

  /**
   * Clean training data by removing duplicates and invalid entries
   */
  private cleanTrainingData(data: TrainingExample[]): TrainingExample[] {
    const seen = new Set<string>();
    const cleaned: TrainingExample[] = [];
    
    for (const example of data) {
      // Create a hash of the features for duplicate detection
      const featureHash = JSON.stringify(example.features);
      
      if (!seen.has(featureHash) && this.isValidExample(example)) {
        seen.add(featureHash);
        cleaned.push(example);
      }
    }
    
    console.log(`Cleaned data: ${data.length} → ${cleaned.length} examples`);
    return cleaned;
  }

  /**
   * Validate training example
   */
  private isValidExample(example: TrainingExample): boolean {
    const { features, label } = example;
    
    // Check label is valid
    if (label !== 0 && label !== 1) return false;
    
    // Check all features are numbers and within valid ranges
    const checks = [
      features.messageDuration >= 0,
      features.messageCount >= 0,
      features.participationBalance >= 0 && features.participationBalance <= 1,
      features.intentDetected === 0 || features.intentDetected === 1,
      features.contactShared === 0 || features.contactShared === 1,
      features.escalationSpeed >= 0 && features.escalationSpeed <= 1,
      features.obfuscationUsed === 0 || features.obfuscationUsed === 1,
      features.timeToFirstIntent >= 0,
      features.timeToContactShare >= 0,
      features.messageComplexity >= 0 && features.messageComplexity <= 1,
      features.symbolDensity >= 0 && features.symbolDensity <= 1
    ];
    
    return checks.every(check => check);
  }

  /**
   * Balance dataset to prevent class imbalance
   */
  private balanceDataset(data: TrainingExample[]): TrainingExample[] {
    const positive = data.filter(d => d.label === 1);
    const negative = data.filter(d => d.label === 0);
    
    const targetSize = Math.min(positive.length, negative.length);
    
    // If we have enough of both classes, balance them
    if (targetSize > 10) {
      const balancedPositive = this.shuffleArray(positive).slice(0, targetSize);
      const balancedNegative = this.shuffleArray(negative).slice(0, targetSize);
      
      console.log(`Balanced dataset: ${positive.length}/${negative.length} → ${targetSize}/${targetSize}`);
      return this.shuffleArray([...balancedPositive, ...balancedNegative]);
    }
    
    // If we don't have enough data, return all
    return data;
  }

  /**
   * Normalize features for better training performance
   */
  private normalizeFeatures(data: TrainingExample[]): TrainingExample[] {
    // Features are already normalized in the MLAnalyzer.featuresToArray method
    // This method could apply additional normalization if needed
    return data;
  }

  /**
   * Calculate statistics about the training data
   */
  private calculateDataStats(data: TrainingExample[]): TrainingDataStats {
    const positiveExamples = data.filter(d => d.label === 1).length;
    const negativeExamples = data.filter(d => d.label === 0).length;
    
    // Calculate average features
    const avgFeatures: ConversationFeatures = {
      messageDuration: 0,
      messageCount: 0,
      participationBalance: 0,
      intentDetected: 0,
      contactShared: 0,
      escalationSpeed: 0,
      obfuscationUsed: 0,
      timeToFirstIntent: 0,
      timeToContactShare: 0,
      messageComplexity: 0,
      symbolDensity: 0
    };
    
    // Sum all features
    for (const example of data) {
      Object.keys(avgFeatures).forEach(key => {
        avgFeatures[key as keyof ConversationFeatures] += example.features[key as keyof ConversationFeatures];
      });
    }
    
    // Calculate averages
    Object.keys(avgFeatures).forEach(key => {
      avgFeatures[key as keyof ConversationFeatures] /= data.length;
    });
    
    // Calculate feature ranges
    const featureRanges: any = {};
    Object.keys(avgFeatures).forEach(key => {
      const values = data.map(d => d.features[key as keyof ConversationFeatures]);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
      const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
      const std = Math.sqrt(variance);
      
      featureRanges[key] = { min, max, mean, std };
    });
    
    return {
      totalExamples: data.length,
      positiveExamples,
      negativeExamples,
      classBalance: positiveExamples / data.length,
      averageFeatures: avgFeatures,
      featureRanges
    };
  }

  /**
   * Save training data to database for future use
   * Requirements: 11.5 - Store training data in MongoDB
   */
  async saveTrainingData(data: TrainingExample[]): Promise<void> {
    try {
      // In a real implementation, this would save to MongoDB
      // For now, we'll save to a JSON file as backup
      const fs = require('fs');
      const path = require('path');
      
      const dataDir = path.join(__dirname, 'data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      
      const timestamp = new Date().toISOString().split('T')[0];
      const filename = path.join(dataDir, `training_data_${timestamp}.json`);
      
      fs.writeFileSync(filename, JSON.stringify(data, null, 2));
      console.log(`Training data saved to ${filename}`);
    } catch (error) {
      console.error('Error saving training data:', error);
      throw error;
    }
  }

  /**
   * Load training data from database or file
   */
  async loadTrainingData(filename?: string): Promise<TrainingExample[]> {
    try {
      const fs = require('fs');
      const path = require('path');
      
      if (filename) {
        const filepath = path.join(__dirname, 'data', filename);
        if (fs.existsSync(filepath)) {
          const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
          console.log(`Loaded ${data.length} training examples from ${filename}`);
          return data;
        }
      }
      
      // If no specific file, generate synthetic data
      console.log('No training data file found, generating synthetic data...');
      return await this.collectTrainingData();
    } catch (error) {
      console.error('Error loading training data:', error);
      throw error;
    }
  }

  /**
   * Split data into training and validation sets
   * Requirements: 11.2 - Implement model training workflow with validation split
   */
  splitTrainingData(data: TrainingExample[], validationRatio: number = 0.2): {
    training: TrainingExample[];
    validation: TrainingExample[];
  } {
    const shuffled = this.shuffleArray([...data]);
    const splitIndex = Math.floor(shuffled.length * (1 - validationRatio));
    
    return {
      training: shuffled.slice(0, splitIndex),
      validation: shuffled.slice(splitIndex)
    };
  }

  /**
   * Train model with collected data
   * Requirements: 11.2 - Automatically retrain when sufficient new violation data is collected
   */
  async trainModelWithData(minExamples: number = 10): Promise<{
    success: boolean;
    accuracy: number;
    modelVersion: string;
  }> {
    try {
      console.log('Starting model training workflow...');
      
      // Collect training data
      const rawData = await this.collectTrainingData();
      
      if (rawData.length < minExamples) {
        throw new Error(`Insufficient training data: ${rawData.length} < ${minExamples}`);
      }
      
      // Preprocess data
      const { processedData, stats } = await this.preprocessTrainingData(rawData);
      
      // Save training data
      await this.saveTrainingData(processedData);
      
      // Train model
      const trainingResult = await this.mlAnalyzer.trainModel(processedData);
      
      // Save model if accuracy threshold is met
      let modelVersion = '';
      if (trainingResult.meetsAccuracyThreshold) {
        modelVersion = await this.mlAnalyzer.saveModel();
        console.log(`Model training successful! Version: ${modelVersion}, Accuracy: ${(trainingResult.accuracy * 100).toFixed(2)}%`);
      } else {
        console.warn(`Model accuracy ${(trainingResult.accuracy * 100).toFixed(2)}% below threshold (85%)`);
      }
      
      return {
        success: trainingResult.meetsAccuracyThreshold,
        accuracy: trainingResult.accuracy,
        modelVersion
      };
    } catch (error) {
      console.error('Error in model training workflow:', error);
      throw error;
    }
  }

  /**
   * Utility method to shuffle array
   */
  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * Get training data statistics
   */
  async getTrainingDataStats(): Promise<TrainingDataStats | null> {
    try {
      const data = await this.loadTrainingData();
      const { stats } = await this.preprocessTrainingData(data);
      return stats;
    } catch (error) {
      console.error('Error getting training data stats:', error);
      return null;
    }
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.mlAnalyzer.dispose();
  }
}