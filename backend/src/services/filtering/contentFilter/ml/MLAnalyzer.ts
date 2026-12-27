// Lazy-import TensorFlow to avoid heavy initialization during module load
import type { ConversationFeatures, TrainingExample, TrainingResult } from '../interfaces/MLInterfaces';
import type { Message, Timeline } from '../interfaces/DataInterfaces';
let tf: any = null;
import path from 'path';
import fs from 'fs';

export class MLAnalyzer {
  private model: any = null;
  private modelPath: string;
  private modelLoaded: boolean = false;

  constructor() {
    this.modelPath = path.join(__dirname, 'models');
    this.ensureModelDirectory();
    // Do not initialize TF on construction. Initialization happens lazily
    // when a method that needs TF is called.
  }

  /**
   * Initialize TensorFlow.js backend for Node.js
   */
  private async initializeTensorFlow(): Promise<void> {
    if (tf) return;
    try {
      // Dynamic import to avoid loading TF during module import
      const tfModule = await import('@tensorflow/tfjs');
      // Try to import CPU backend - optional; if not present, TF will pick a backend
      try {
        await import('@tensorflow/tfjs-backend-cpu');
      } catch (e) {
        // ignore - backend may not be installed separately
      }

      tf = tfModule;
      // Set backend to CPU for Node.js compatibility if available
      if (typeof tf.setBackend === 'function') {
        try {
          await tf.setBackend('cpu');
        } catch (e) {
          // ignore backend set failures
        }
      }

      if (typeof tf.ready === 'function') {
        try {
          await tf.ready();
        } catch (e) {
          // ignore
        }
      }

      console.log('TensorFlow.js initialized lazily with CPU backend (if available)');
    } catch (error) {
      console.warn('TensorFlow.js lazy initialization failed:', error);
    }
  }

  /**
   * Ensure the models directory exists
   */
  private ensureModelDirectory(): void {
    if (!fs.existsSync(this.modelPath)) {
      fs.mkdirSync(this.modelPath, { recursive: true });
    }
  }

  /**
   * Check if model is loaded and ready for predictions
   */
  async isModelLoaded(): Promise<boolean> {
    return this.modelLoaded && this.model !== null;
  }

  /**
   * Load the trained model from disk
   * Requirements: 11.2 - Model saving/loading with versioning support
   */
  async loadModel(version: string = 'latest'): Promise<boolean> {
    await this.initializeTensorFlow();
    try {
      const modelFilePath = path.join(this.modelPath, `model-${version}`, 'model.json');

      if (fs.existsSync(modelFilePath)) {
        this.model = await tf.loadLayersModel(`file://${modelFilePath}`);
        this.modelLoaded = true;
        console.log(`ML model version ${version} loaded successfully`);
        return true;
      } else {
        console.warn(`Model version ${version} not found, creating new model`);
        this.createModel();
        return false;
      }
    } catch (error) {
      console.error('Error loading ML model:', error);
      this.createModel(); // Fallback to new model
      return false;
    }
  }

  /**
   * Create neural network model architecture
   * Requirements: 11.1 - 64→32→16 neuron architecture with dropout layers
   */
  private createModel(): void {
    if (!tf) {
      // If TF is not initialized, create a minimal mock object to avoid runtime crashes.
      throw new Error('TensorFlow not initialized. Call loadModel or initializeTensorFlow first.');
    }

    this.model = tf.sequential({
      layers: [
        // Input layer: 11 conversation features
        tf.layers.dense({
          inputShape: [11],
          units: 64,
          activation: 'relu',
          name: 'input_layer'
        }),

        // Dropout for overfitting prevention
        tf.layers.dropout({
          rate: 0.3,
          name: 'dropout_1'
        }),

        // First hidden layer: 64 → 32 neurons
        tf.layers.dense({
          units: 32,
          activation: 'relu',
          name: 'hidden_layer_1'
        }),

        // Dropout for overfitting prevention
        tf.layers.dropout({
          rate: 0.2,
          name: 'dropout_2'
        }),

        // Second hidden layer: 32 → 16 neurons
        tf.layers.dense({
          units: 16,
          activation: 'relu',
          name: 'hidden_layer_2'
        }),

        // Dropout for overfitting prevention
        tf.layers.dropout({
          rate: 0.1,
          name: 'dropout_3'
        }),

        // Output layer: Binary classification with sigmoid activation
        tf.layers.dense({
          units: 1,
          activation: 'sigmoid',
          name: 'output_layer'
        })
      ]
    });

    // Compile the model
    this.model.compile({
      optimizer: tf.train.adam(0.001),
      loss: 'binaryCrossentropy',
      metrics: ['accuracy']
    });

    this.modelLoaded = true;
    console.log('New ML model created with architecture: 11 → 64 → 32 → 16 → 1');
  }

  /**
   * Make prediction on conversation features
   * Requirements: 11.1 - Binary classification output with probability scores
   */
  async predict(features: ConversationFeatures): Promise<number> {
    if (!this.modelLoaded || !this.model) {
      console.warn('Model not loaded, returning 0 prediction');
      return 0;
    }

    await this.initializeTensorFlow();

    try {
      // Convert features to tensor
      const inputTensor = tf.tensor2d([this.featuresToArray(features)]);

      // Make prediction
      const prediction = this.model.predict(inputTensor);
      const predictionValue = await prediction.data();

      // Clean up tensors
      if (typeof inputTensor.dispose === 'function') inputTensor.dispose();
      if (prediction && typeof prediction.dispose === 'function') prediction.dispose();

      // Return probability score (0-1)
      return predictionValue[0];
    } catch (error) {
      console.error('Error making ML prediction:', error);
      return 0;
    }
  }

  /**
   * Train the model with new data
   * Requirements: 11.2 - Achieve minimum 85% accuracy on validation data
   */
  async trainModel(trainingData: TrainingExample[]): Promise<TrainingResult> {
    await this.initializeTensorFlow();

    if (!this.model) {
      this.createModel();
    }

    if (trainingData.length < 10) {
      throw new Error('Insufficient training data. Need at least 10 examples.');
    }

    try {
      // Split data into training and validation sets (80/20)
      const shuffled = this.shuffleArray([...trainingData]);
      const splitIndex = Math.floor(shuffled.length * 0.8);
      const trainData = shuffled.slice(0, splitIndex);
      const validationData = shuffled.slice(splitIndex);

      // Prepare training tensors
  const trainFeatures = tf.tensor2d(trainData.map(d => this.featuresToArray(d.features)));
  const trainLabels = tf.tensor2d(trainData.map(d => [d.label]));

  // Prepare validation tensors
  const validationFeatures = tf.tensor2d(validationData.map(d => this.featuresToArray(d.features)));
  const validationLabels = tf.tensor2d(validationData.map(d => [d.label]));

      // Train the model
      const history = await this.model!.fit(trainFeatures, trainLabels, {
        epochs: 100,
        batchSize: 32,
        validationData: [validationFeatures, validationLabels],
        shuffle: true,
        callbacks: {
          onEpochEnd: (epoch: number, logs?: { [key: string]: number }) => {
            if (epoch % 10 === 0) {
              console.log(`Epoch ${epoch}: loss=${logs?.loss?.toFixed(4)}, accuracy=${logs?.acc?.toFixed(4)}, val_accuracy=${logs?.val_acc?.toFixed(4)}`);
            }
          }
        }
      });

      // Calculate final validation accuracy
      const finalAccuracy = history.history.val_acc?.[history.history.val_acc.length - 1] as number || 0;

      // Clean up tensors
      trainFeatures.dispose();
      trainLabels.dispose();
      validationFeatures.dispose();
      validationLabels.dispose();

      const result: TrainingResult = {
        accuracy: finalAccuracy,
        loss: history.history.loss[history.history.loss.length - 1] as number,
        epochs: history.history.loss.length,
        trainingSize: trainData.length,
        validationSize: validationData.length,
        meetsAccuracyThreshold: finalAccuracy >= 0.85
      };

      console.log(`Training completed: Accuracy=${(finalAccuracy * 100).toFixed(2)}%, Threshold met: ${result.meetsAccuracyThreshold}`);

      return result;
    } catch (error) {
      console.error('Error training ML model:', error);
      throw error;
    }
  }

  /**
   * Save the trained model to disk
   * Requirements: 11.2 - Model saving/loading with versioning support
   */
  async saveModel(version: string = new Date().toISOString().split('T')[0]): Promise<string> {
    if (!this.model) {
      throw new Error('No model to save');
    }

    try {
      const versionPath = path.join(this.modelPath, `model-${version}`);

      if (!fs.existsSync(versionPath)) {
        fs.mkdirSync(versionPath, { recursive: true });
      }

      const saveUrl = `file://${versionPath}`;
      await this.model.save(saveUrl);

      // Save metadata
      const metadata = {
        version,
        savedAt: new Date().toISOString(),
        architecture: '11→64→32→16→1',
        framework: 'TensorFlow.js'
      };

      fs.writeFileSync(
        path.join(versionPath, 'metadata.json'),
        JSON.stringify(metadata, null, 2)
      );

      console.log(`Model saved as version ${version}`);
      return version;
    } catch (error) {
      console.error('Error saving ML model:', error);
      throw error;
    }
  }

  /**
   * Extract features from conversation data
   * Requirements: 11.3 - 11 conversation features evaluation
   */
  extractFeatures(conversation: Message[], timeline: Timeline): ConversationFeatures {
    const totalMessages = conversation.length;
    const userMessages = conversation.filter(msg => msg.userId === timeline.userId);
    const otherMessages = conversation.filter(msg => msg.userId !== timeline.userId);

    // Calculate conversation duration in hours
    const startTime = new Date(conversation[0]?.timestamp || Date.now());
    const endTime = new Date(conversation[conversation.length - 1]?.timestamp || Date.now());
    const messageDuration = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);

    // Calculate participation balance (0.5 = equal, 0 = only user, 1 = only other)
    const participationBalance = totalMessages > 0 ? otherMessages.length / totalMessages : 0.5;

    // Detect intent patterns in messages
    const intentDetected = this.hasIntentPatterns(conversation) ? 1 : 0;

    // Detect contact sharing attempts
    const contactShared = this.hasContactInfo(conversation) ? 1 : 0;

    // Calculate escalation speed (0 = slow, 1 = very fast)
    const escalationSpeed = this.calculateEscalationSpeed(conversation, timeline);

    // Detect obfuscation usage
    const obfuscationUsed = this.hasObfuscation(conversation) ? 1 : 0;

    // Time to first intent (hours)
    const timeToFirstIntent = this.getTimeToFirstIntent(conversation, timeline);

    // Time to contact share (hours)
    const timeToContactShare = this.getTimeToContactShare(conversation, timeline);

    // Average message complexity (0-1)
    const messageComplexity = this.calculateMessageComplexity(conversation);

    // Symbol density (0-1)
    const symbolDensity = this.calculateSymbolDensity(conversation);

    return {
      messageDuration: Math.min(messageDuration, 168), // Cap at 1 week
      messageCount: Math.min(totalMessages, 1000), // Cap at 1000 messages
      participationBalance,
      intentDetected,
      contactShared,
      escalationSpeed,
      obfuscationUsed,
      timeToFirstIntent: Math.min(timeToFirstIntent, 168), // Cap at 1 week
      timeToContactShare: Math.min(timeToContactShare, 168), // Cap at 1 week
      messageComplexity,
      symbolDensity
    };
  }

  /**
   * Convert features object to array for tensor input
   */
  private featuresToArray(features: ConversationFeatures): number[] {
    return [
      features.messageDuration / 168, // Normalize to 0-1 (1 week max)
      features.messageCount / 1000, // Normalize to 0-1 (1000 messages max)
      features.participationBalance,
      features.intentDetected,
      features.contactShared,
      features.escalationSpeed,
      features.obfuscationUsed,
      features.timeToFirstIntent / 168, // Normalize to 0-1
      features.timeToContactShare / 168, // Normalize to 0-1
      features.messageComplexity,
      features.symbolDensity
    ];
  }

  /**
   * Shuffle array for training/validation split
   */
  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // Helper methods for feature extraction
  private hasIntentPatterns(conversation: Message[]): boolean {
    const intentPatterns = [
      /can\s+i\s+get\s+your\s+(number|phone|contact|email|insta|snap)/i,
      /what'?s\s+your\s+(number|phone|contact|email)/i,
      /give\s+me\s+your\s+(number|phone|contact)/i,
      /add\s+me\s+on\s+(instagram|facebook|snap|whatsapp)/i,
      /let'?s\s+(chat|talk|connect)\s+(on|outside|off)/i
    ];

    return conversation.some(msg =>
      intentPatterns.some(pattern => pattern.test(msg.message))
    );
  }

  private hasContactInfo(conversation: Message[]): boolean {
    const contactPatterns = [
      /\b\d{10,15}\b/, // Phone numbers
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/, // Email
      /@[A-Za-z0-9._]+/, // Social media handles
      /\b[A-Za-z0-9]{15,}\b/ // Random strings (obfuscated)
    ];

    return conversation.some(msg =>
      contactPatterns.some(pattern => pattern.test(msg.message))
    );
  }

  private hasObfuscation(conversation: Message[]): boolean {
    const obfuscationPatterns = [
      /\b\d(\s+\d){9,}\b/, // Spaced numbers
      /\b(nine|eight|seven|six|five|four|three|two|one|zero)\b/i, // Word numbers
      /\b[A-Za-z0-9]{15,}\b/ // Long random strings
    ];

    return conversation.some(msg =>
      obfuscationPatterns.some(pattern => pattern.test(msg.message))
    );
  }

  private calculateEscalationSpeed(conversation: Message[], timeline: Timeline): number {
    if (conversation.length < 2) return 0;

    const firstMessage = new Date(conversation[0].timestamp);
    const lastMessage = new Date(conversation[conversation.length - 1].timestamp);
    const durationHours = (lastMessage.getTime() - firstMessage.getTime()) / (1000 * 60 * 60);

    // Very fast: < 1 hour = 1, Slow: > 24 hours = 0
    return Math.max(0, Math.min(1, (24 - durationHours) / 24));
  }

  private getTimeToFirstIntent(conversation: Message[], timeline: Timeline): number {
    const firstMessage = new Date(conversation[0]?.timestamp || Date.now());

    for (const msg of conversation) {
      if (this.hasIntentPatterns([msg])) {
        const intentTime = new Date(msg.timestamp);
        return (intentTime.getTime() - firstMessage.getTime()) / (1000 * 60 * 60);
      }
    }

    return 168; // Default to 1 week if no intent found
  }

  private getTimeToContactShare(conversation: Message[], timeline: Timeline): number {
    const firstMessage = new Date(conversation[0]?.timestamp || Date.now());

    for (const msg of conversation) {
      if (this.hasContactInfo([msg])) {
        const shareTime = new Date(msg.timestamp);
        return (shareTime.getTime() - firstMessage.getTime()) / (1000 * 60 * 60);
      }
    }

    return 168; // Default to 1 week if no contact shared
  }

  private calculateMessageComplexity(conversation: Message[]): number {
    if (conversation.length === 0) return 0;

    const complexityScores = conversation.map(msg => {
      const wordCount = msg.message.split(/\s+/).length;
      const charCount = msg.message.length;
      const uniqueChars = new Set(msg.message.toLowerCase()).size;

      // Normalize complexity (0-1)
      return Math.min(1, (wordCount * 0.1 + charCount * 0.01 + uniqueChars * 0.02) / 3);
    });

    return complexityScores.reduce((sum, score) => sum + score, 0) / complexityScores.length;
  }

  private calculateSymbolDensity(conversation: Message[]): number {
    if (conversation.length === 0) return 0;

    const densityScores = conversation.map(msg => {
      const symbolCount = (msg.message.match(/[^a-zA-Z0-9\s]/g) || []).length;
      return msg.message.length > 0 ? symbolCount / msg.message.length : 0;
    });

    return densityScores.reduce((sum, score) => sum + score, 0) / densityScores.length;
  }

  /**
   * Get model information
   */
  getModelInfo(): { loaded: boolean; architecture?: string } {
    return {
      loaded: this.modelLoaded,
      architecture: this.modelLoaded ? '11→64→32→16→1' : undefined
    };
  }

  /**
   * Dispose of the model and free memory
   */
  dispose(): void {
    if (this.model) {
      this.model.dispose();
      this.model = null;
      this.modelLoaded = false;
    }
  }
}