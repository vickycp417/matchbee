/**
 * Message Queue for high-volume content filtering scenarios
 * Requirements: 8.6, 8.8 - Message queue processing and fallback mechanisms
 */

import { EventEmitter } from 'events';
import { ContentFilterService } from '../ContentFilterService';
import { MessageAnalysisRequest, FilterResult } from '../interfaces/DataInterfaces';

export interface QueuedMessage {
  id: string;
  request: MessageAnalysisRequest;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  timestamp: Date;
  retryCount: number;
  maxRetries: number;
  callback?: (result: FilterResult) => void;
}

export interface QueueStats {
  totalQueued: number;
  processing: number;
  completed: number;
  failed: number;
  averageProcessingTime: number;
  queueLength: number;
}

export interface QueueConfig {
  maxConcurrentProcessing: number;
  maxQueueSize: number;
  processingTimeout: number;
  retryDelay: number;
  priorityWeights: {
    urgent: number;
    high: number;
    medium: number;
    low: number;
  };
}

export class MessageQueue extends EventEmitter {
  private queue: QueuedMessage[] = [];
  private processing: Map<string, QueuedMessage> = new Map();
  private contentFilter: ContentFilterService;
  private config: QueueConfig;
  private stats: QueueStats;
  private isProcessing: boolean = false;

  constructor(config?: Partial<QueueConfig>) {
    super();
    
    this.config = {
      maxConcurrentProcessing: 10,
      maxQueueSize: 1000,
      processingTimeout: 5000, // 5 seconds
      retryDelay: 1000, // 1 second
      priorityWeights: {
        urgent: 4,
        high: 3,
        medium: 2,
        low: 1
      },
      ...config
    };

    this.contentFilter = new ContentFilterService({
      performanceMode: 'fast',
      enableCaching: true
    });

    this.stats = {
      totalQueued: 0,
      processing: 0,
      completed: 0,
      failed: 0,
      averageProcessingTime: 0,
      queueLength: 0
    };

    this.startProcessing();
  }

  /**
   * Add message to processing queue
   */
  public async enqueue(
    request: MessageAnalysisRequest,
    priority: 'low' | 'medium' | 'high' | 'urgent' = 'medium',
    callback?: (result: FilterResult) => void
  ): Promise<string> {
    try {
      // Check queue size limit
      if (this.queue.length >= this.config.maxQueueSize) {
        throw new Error('Queue is full - rejecting new messages');
      }

      const messageId = this.generateMessageId();
      const queuedMessage: QueuedMessage = {
        id: messageId,
        request,
        priority,
        timestamp: new Date(),
        retryCount: 0,
        maxRetries: 3,
        callback
      };

      // Insert message based on priority
      this.insertByPriority(queuedMessage);
      
      this.stats.totalQueued++;
      this.stats.queueLength = this.queue.length;

      console.log(`[MessageQueue] Enqueued message ${messageId} with ${priority} priority`);
      
      this.emit('messageQueued', { messageId, priority, queueLength: this.queue.length });
      
      return messageId;

    } catch (error) {
      console.error('[MessageQueue] Failed to enqueue message:', error);
      throw error;
    }
  }

  /**
   * Process messages in queue with priority and concurrency control
   */
  private async startProcessing(): Promise<void> {
    this.isProcessing = true;

    while (this.isProcessing) {
      try {
        // Check if we can process more messages
        if (this.processing.size >= this.config.maxConcurrentProcessing || this.queue.length === 0) {
          await this.sleep(100); // Wait 100ms before checking again
          continue;
        }

        // Get next message from queue
        const message = this.queue.shift();
        if (!message) continue;

        // Start processing
        this.processing.set(message.id, message);
        this.stats.processing = this.processing.size;
        this.stats.queueLength = this.queue.length;

        // Process message asynchronously
        this.processMessage(message).catch(error => {
          console.error(`[MessageQueue] Processing failed for message ${message.id}:`, error);
        });

      } catch (error) {
        console.error('[MessageQueue] Queue processing error:', error);
        await this.sleep(1000); // Wait 1 second before retrying
      }
    }
  }

  /**
   * Process individual message
   */
  private async processMessage(message: QueuedMessage): Promise<void> {
    const startTime = Date.now();
    
    try {
      console.log(`[MessageQueue] Processing message ${message.id} (attempt ${message.retryCount + 1})`);

      // Set processing timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Processing timeout')), this.config.processingTimeout);
      });

      // Process with timeout
      const analysisPromise = this.contentFilter.analyzeMessage(message.request);
      const result = await Promise.race([analysisPromise, timeoutPromise]);

      // Calculate processing time
      const processingTime = Date.now() - startTime;
      this.updateAverageProcessingTime(processingTime);

      // Execute callback if provided
      if (message.callback) {
        try {
          message.callback(result);
        } catch (callbackError) {
          console.error(`[MessageQueue] Callback failed for message ${message.id}:`, callbackError);
        }
      }

      // Update stats
      this.stats.completed++;
      this.processing.delete(message.id);
      this.stats.processing = this.processing.size;

      console.log(`[MessageQueue] Completed message ${message.id} in ${processingTime}ms: ${result.action}`);
      
      this.emit('messageProcessed', { 
        messageId: message.id, 
        result, 
        processingTime,
        attempt: message.retryCount + 1
      });

    } catch (error) {
      console.error(`[MessageQueue] Processing failed for message ${message.id}:`, error);
      
      // Handle retry logic
      await this.handleProcessingFailure(message, error as Error);
    }
  }

  /**
   * Handle processing failures with retry logic
   */
  private async handleProcessingFailure(message: QueuedMessage, error: Error): Promise<void> {
    message.retryCount++;

    if (message.retryCount <= message.maxRetries) {
      console.log(`[MessageQueue] Retrying message ${message.id} (attempt ${message.retryCount}/${message.maxRetries})`);
      
      // Wait before retry
      await this.sleep(this.config.retryDelay * message.retryCount);
      
      // Re-queue with higher priority for retry
      const retryPriority = message.priority === 'low' ? 'medium' : 
                           message.priority === 'medium' ? 'high' : 'urgent';
      message.priority = retryPriority;
      
      this.insertByPriority(message);
      
      this.emit('messageRetry', { 
        messageId: message.id, 
        attempt: message.retryCount,
        error: error.message
      });
      
    } else {
      console.error(`[MessageQueue] Message ${message.id} failed after ${message.maxRetries} attempts`);
      
      // Execute callback with fallback result
      if (message.callback) {
        try {
          const fallbackResult = this.createFallbackResult(message.request, error);
          message.callback(fallbackResult);
        } catch (callbackError) {
          console.error(`[MessageQueue] Fallback callback failed for message ${message.id}:`, callbackError);
        }
      }

      // Update stats
      this.stats.failed++;
      this.processing.delete(message.id);
      this.stats.processing = this.processing.size;

      this.emit('messageFailed', { 
        messageId: message.id, 
        error: error.message,
        attempts: message.retryCount
      });
    }
  }

  /**
   * Insert message into queue based on priority
   */
  private insertByPriority(message: QueuedMessage): void {
    const messageWeight = this.config.priorityWeights[message.priority];
    
    let insertIndex = this.queue.length;
    
    // Find insertion point based on priority
    for (let i = 0; i < this.queue.length; i++) {
      const queuedWeight = this.config.priorityWeights[this.queue[i].priority];
      if (messageWeight > queuedWeight) {
        insertIndex = i;
        break;
      }
    }
    
    this.queue.splice(insertIndex, 0, message);
  }

  /**
   * Get current queue statistics
   */
  public getStats(): QueueStats {
    return {
      ...this.stats,
      queueLength: this.queue.length,
      processing: this.processing.size
    };
  }

  /**
   * Get queue health status
   */
  public getHealthStatus(): any {
    const stats = this.getStats();
    const successRate = stats.totalQueued > 0 ? 
      ((stats.completed / stats.totalQueued) * 100) : 100;
    
    return {
      healthy: successRate > 90 && stats.queueLength < this.config.maxQueueSize * 0.8,
      stats,
      successRate: Math.round(successRate * 100) / 100,
      queueUtilization: Math.round((stats.queueLength / this.config.maxQueueSize) * 100),
      processingUtilization: Math.round((stats.processing / this.config.maxConcurrentProcessing) * 100)
    };
  }

  /**
   * Stop queue processing
   */
  public async stop(): Promise<void> {
    console.log('[MessageQueue] Stopping queue processing...');
    this.isProcessing = false;
    
    // Wait for current processing to complete
    while (this.processing.size > 0) {
      await this.sleep(100);
    }
    
    console.log('[MessageQueue] Queue processing stopped');
  }

  // Private helper methods

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private updateAverageProcessingTime(newTime: number): void {
    const totalProcessed = this.stats.completed + this.stats.failed;
    if (totalProcessed === 0) {
      this.stats.averageProcessingTime = newTime;
    } else {
      this.stats.averageProcessingTime = 
        (this.stats.averageProcessingTime * (totalProcessed - 1) + newTime) / totalProcessed;
    }
  }

  private createFallbackResult(request: MessageAnalysisRequest, error: Error): FilterResult {
    return {
      action: 'ALLOW', // Safe fallback
      riskScore: 0,
      confidence: 0,
      detectedPatterns: [],
      recommendation: {
        primaryAction: 'ALLOW',
        reasoning: `Queue processing failed: ${error.message}`,
        alternatives: [],
        confidence: 0
      },
      shouldBlock: false,
      processingTime: 0,
      tierUsed: 1
    };
  }
}

// Export singleton instance
export const messageQueue = new MessageQueue();