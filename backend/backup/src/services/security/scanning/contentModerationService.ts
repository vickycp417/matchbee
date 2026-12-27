import crypto from 'crypto';
import { logger } from '../../../utils/logger';
import { ContentScanResult, ModerationAction, ThreatType } from '../../../types/security';

export interface ContentModerationConfig {
  enableTextModeration: boolean;
  enableImageModeration: boolean;
  enableVideoModeration: boolean;
  strictnessLevel: 'low' | 'medium' | 'high';
  autoBlockThreshold: number;
  reviewQueueThreshold: number;
  allowedLanguages: string[];
  blockedKeywords: string[];
  customRules: ModerationRule[];
}

export interface ModerationRule {
  id: string;
  name: string;
  type: 'keyword' | 'pattern' | 'image_analysis' | 'custom';
  pattern?: string | RegExp;
  keywords?: string[];
  action: 'block' | 'flag' | 'review';
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
}

export interface ModerationContext {
  userId?: string;
  contentType: 'text' | 'image' | 'video' | 'audio';
  source: 'chat' | 'profile' | 'post' | 'comment';
  metadata?: Record<string, any>;
}

export class ContentModerationService {
  private config: ContentModerationConfig;
  private textModerator: TextModerationEngine;
  private imageModerator: ImageModerationEngine;
  private videoModerator: VideoModerationEngine;

  constructor(config?: Partial<ContentModerationConfig>) {
    this.config = {
      enableTextModeration: true,
      enableImageModeration: true,
      enableVideoModeration: true,
      strictnessLevel: 'medium',
      autoBlockThreshold: 0.8,
      reviewQueueThreshold: 0.6,
      allowedLanguages: ['en', 'es', 'fr', 'de'],
      blockedKeywords: [
        // Explicit content
        'explicit', 'nsfw', 'adult',
        // Harassment
        'harassment', 'bullying', 'hate',
        // Spam
        'spam', 'scam', 'phishing',
        // Violence
        'violence', 'threat', 'harm'
      ],
      customRules: [],
      ...config
    };

    this.textModerator = new TextModerationEngine(this.config);
    this.imageModerator = new ImageModerationEngine(this.config);
    this.videoModerator = new VideoModerationEngine(this.config);
  }

  /**
   * Moderate text content
   */
  async moderateText(
    text: string,
    context: ModerationContext
  ): Promise<ContentScanResult> {
    const scanId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      if (!this.config.enableTextModeration) {
        return this.createCleanResult(scanId);
      }

      logger.info('Starting text moderation', {
        scanId,
        textLength: text.length,
        userId: context.userId,
        source: context.source
      });

      const result = await this.textModerator.moderate(text, context, scanId);
      
      logger.info('Text moderation completed', {
        scanId,
        appropriate: result.appropriate,
        flagCount: result.flags.length,
        confidence: result.confidence,
        duration: Date.now() - startTime
      });

      return result;

    } catch (error) {
      logger.error('Text moderation failed', {
        scanId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return {
        appropriate: false,
        flags: ['moderation_error'],
        confidence: 0.5,
        scanId,
        moderationActions: [{
          action: 'review',
          reason: 'Moderation system error',
          confidence: 1.0
        }]
      };
    }
  }

  /**
   * Moderate image content
   */
  async moderateImage(
    imageBuffer: Buffer,
    filename: string,
    context: ModerationContext
  ): Promise<ContentScanResult> {
    const scanId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      if (!this.config.enableImageModeration) {
        return this.createCleanResult(scanId);
      }

      logger.info('Starting image moderation', {
        scanId,
        filename,
        imageSize: imageBuffer.length,
        userId: context.userId,
        source: context.source
      });

      const result = await this.imageModerator.moderate(imageBuffer, filename, context, scanId);
      
      logger.info('Image moderation completed', {
        scanId,
        appropriate: result.appropriate,
        flagCount: result.flags.length,
        confidence: result.confidence,
        duration: Date.now() - startTime
      });

      return result;

    } catch (error) {
      logger.error('Image moderation failed', {
        scanId,
        filename,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return {
        appropriate: false,
        flags: ['moderation_error'],
        confidence: 0.5,
        scanId,
        moderationActions: [{
          action: 'review',
          reason: 'Image moderation system error',
          confidence: 1.0
        }]
      };
    }
  }

  /**
   * Moderate video content
   */
  async moderateVideo(
    videoBuffer: Buffer,
    filename: string,
    context: ModerationContext
  ): Promise<ContentScanResult> {
    const scanId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      if (!this.config.enableVideoModeration) {
        return this.createCleanResult(scanId);
      }

      logger.info('Starting video moderation', {
        scanId,
        filename,
        videoSize: videoBuffer.length,
        userId: context.userId,
        source: context.source
      });

      const result = await this.videoModerator.moderate(videoBuffer, filename, context, scanId);
      
      logger.info('Video moderation completed', {
        scanId,
        appropriate: result.appropriate,
        flagCount: result.flags.length,
        confidence: result.confidence,
        duration: Date.now() - startTime
      });

      return result;

    } catch (error) {
      logger.error('Video moderation failed', {
        scanId,
        filename,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      return {
        appropriate: false,
        flags: ['moderation_error'],
        confidence: 0.5,
        scanId,
        moderationActions: [{
          action: 'review',
          reason: 'Video moderation system error',
          confidence: 1.0
        }]
      };
    }
  }

  /**
   * Get moderation statistics
   */
  async getModerationStats(): Promise<{
    totalScanned: number;
    blocked: number;
    flagged: number;
    approved: number;
    averageConfidence: number;
    topFlags: Array<{ flag: string; count: number }>;
  }> {
    // In a real implementation, this would query a database
    return {
      totalScanned: 0,
      blocked: 0,
      flagged: 0,
      approved: 0,
      averageConfidence: 0,
      topFlags: []
    };
  }

  /**
   * Update moderation configuration
   */
  async updateConfig(newConfig: Partial<ContentModerationConfig>): Promise<void> {
    this.config = { ...this.config, ...newConfig };
    
    // Update engine configurations
    this.textModerator.updateConfig(this.config);
    this.imageModerator.updateConfig(this.config);
    this.videoModerator.updateConfig(this.config);

    logger.info('Content moderation configuration updated', {
      strictnessLevel: this.config.strictnessLevel,
      autoBlockThreshold: this.config.autoBlockThreshold
    });
  }

  /**
   * Add custom moderation rule
   */
  async addCustomRule(rule: ModerationRule): Promise<void> {
    this.config.customRules.push(rule);
    
    logger.info('Custom moderation rule added', {
      ruleId: rule.id,
      ruleName: rule.name,
      ruleType: rule.type
    });
  }

  /**
   * Remove custom moderation rule
   */
  async removeCustomRule(ruleId: string): Promise<void> {
    this.config.customRules = this.config.customRules.filter(rule => rule.id !== ruleId);
    
    logger.info('Custom moderation rule removed', { ruleId });
  }

  /**
   * Create clean result for disabled moderation
   */
  private createCleanResult(scanId: string): ContentScanResult {
    return {
      appropriate: true,
      flags: [],
      confidence: 1.0,
      scanId,
      moderationActions: [{
        action: 'allow',
        reason: 'Moderation disabled',
        confidence: 1.0
      }]
    };
  }
}

/**
 * Text moderation engine
 */
class TextModerationEngine {
  private config: ContentModerationConfig;

  constructor(config: ContentModerationConfig) {
    this.config = config;
  }

  async moderate(
    text: string,
    context: ModerationContext,
    scanId: string
  ): Promise<ContentScanResult> {
    const flags: string[] = [];
    const actions: ModerationAction[] = [];
    let maxConfidence = 0;

    // Check for blocked keywords
    const keywordResult = this.checkBlockedKeywords(text);
    if (keywordResult.found) {
      flags.push(...keywordResult.flags);
      maxConfidence = Math.max(maxConfidence, keywordResult.confidence);
    }

    // Check for spam patterns
    const spamResult = this.checkSpamPatterns(text);
    if (spamResult.isSpam) {
      flags.push('spam');
      maxConfidence = Math.max(maxConfidence, spamResult.confidence);
    }

    // Check language appropriateness
    const languageResult = this.checkLanguage(text);
    if (!languageResult.appropriate) {
      flags.push('inappropriate_language');
      maxConfidence = Math.max(maxConfidence, languageResult.confidence);
    }

    // Apply custom rules
    const customResult = this.applyCustomRules(text);
    if (customResult.flags.length > 0) {
      flags.push(...customResult.flags);
      maxConfidence = Math.max(maxConfidence, customResult.confidence);
    }

    // Determine action based on confidence and thresholds
    const action = this.determineAction(maxConfidence);
    actions.push({
      action,
      reason: this.getActionReason(flags, maxConfidence),
      confidence: maxConfidence
    });

    return {
      appropriate: flags.length === 0,
      flags,
      confidence: maxConfidence,
      scanId,
      moderationActions: actions
    };
  }

  private checkBlockedKeywords(text: string): {
    found: boolean;
    flags: string[];
    confidence: number;
  } {
    const lowerText = text.toLowerCase();
    const foundKeywords: string[] = [];

    for (const keyword of this.config.blockedKeywords) {
      if (lowerText.includes(keyword.toLowerCase())) {
        foundKeywords.push(keyword);
      }
    }

    return {
      found: foundKeywords.length > 0,
      flags: foundKeywords.map(k => `blocked_keyword_${k}`),
      confidence: foundKeywords.length > 0 ? 0.8 : 0
    };
  }

  private checkSpamPatterns(text: string): {
    isSpam: boolean;
    confidence: number;
  } {
    // Check for excessive repetition
    const words = text.split(/\s+/);
    const wordCounts = new Map<string, number>();
    
    for (const word of words) {
      wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
    }

    const maxRepetition = Math.max(...wordCounts.values());
    const repetitionRatio = maxRepetition / words.length;

    // Check for excessive capitalization
    const capsRatio = (text.match(/[A-Z]/g) || []).length / text.length;

    // Check for excessive punctuation
    const punctuationRatio = (text.match(/[!?.,;:]/g) || []).length / text.length;

    let spamScore = 0;
    if (repetitionRatio > 0.3) spamScore += 0.4;
    if (capsRatio > 0.5) spamScore += 0.3;
    if (punctuationRatio > 0.2) spamScore += 0.3;

    return {
      isSpam: spamScore > 0.5,
      confidence: Math.min(spamScore, 1.0)
    };
  }

  private checkLanguage(text: string): {
    appropriate: boolean;
    confidence: number;
  } {
    // Simple profanity detection (in production, use a proper library)
    const profanityWords = [
      'profanity1', 'profanity2', 'profanity3' // Placeholder
    ];

    const lowerText = text.toLowerCase();
    let profanityCount = 0;

    for (const word of profanityWords) {
      if (lowerText.includes(word)) {
        profanityCount++;
      }
    }

    const profanityRatio = profanityCount / text.split(/\s+/).length;

    return {
      appropriate: profanityCount === 0,
      confidence: profanityCount > 0 ? Math.min(profanityRatio * 2, 1.0) : 0
    };
  }

  private applyCustomRules(text: string): {
    flags: string[];
    confidence: number;
  } {
    const flags: string[] = [];
    let maxConfidence = 0;

    for (const rule of this.config.customRules) {
      if (!rule.enabled) continue;

      let matches = false;

      switch (rule.type) {
        case 'keyword':
          if (rule.keywords) {
            matches = rule.keywords.some(keyword => 
              text.toLowerCase().includes(keyword.toLowerCase())
            );
          }
          break;
        case 'pattern':
          if (rule.pattern) {
            const regex = typeof rule.pattern === 'string' 
              ? new RegExp(rule.pattern, 'i') 
              : rule.pattern;
            matches = regex.test(text);
          }
          break;
      }

      if (matches) {
        flags.push(`custom_rule_${rule.id}`);
        const confidence = this.getSeverityConfidence(rule.severity);
        maxConfidence = Math.max(maxConfidence, confidence);
      }
    }

    return { flags, confidence: maxConfidence };
  }

  private getSeverityConfidence(severity: string): number {
    switch (severity) {
      case 'low': return 0.3;
      case 'medium': return 0.6;
      case 'high': return 0.8;
      case 'critical': return 1.0;
      default: return 0.5;
    }
  }

  private determineAction(confidence: number): 'block' | 'flag' | 'review' | 'allow' {
    if (confidence >= this.config.autoBlockThreshold) {
      return 'block';
    } else if (confidence >= this.config.reviewQueueThreshold) {
      return 'review';
    } else if (confidence > 0) {
      return 'flag';
    } else {
      return 'allow';
    }
  }

  private getActionReason(flags: string[], confidence: number): string {
    if (flags.length === 0) {
      return 'Content appears appropriate';
    }

    const reasons = [];
    if (flags.some(f => f.startsWith('blocked_keyword'))) {
      reasons.push('contains blocked keywords');
    }
    if (flags.includes('spam')) {
      reasons.push('appears to be spam');
    }
    if (flags.includes('inappropriate_language')) {
      reasons.push('contains inappropriate language');
    }
    if (flags.some(f => f.startsWith('custom_rule'))) {
      reasons.push('violates custom rules');
    }

    return `Content flagged: ${reasons.join(', ')} (confidence: ${confidence.toFixed(2)})`;
  }

  updateConfig(config: ContentModerationConfig): void {
    this.config = config;
  }
}

/**
 * Image moderation engine
 */
class ImageModerationEngine {
  private config: ContentModerationConfig;

  constructor(config: ContentModerationConfig) {
    this.config = config;
  }

  async moderate(
    imageBuffer: Buffer,
    filename: string,
    context: ModerationContext,
    scanId: string
  ): Promise<ContentScanResult> {
    const flags: string[] = [];
    const actions: ModerationAction[] = [];
    let maxConfidence = 0;

    // Check image metadata
    const metadataResult = await this.checkImageMetadata(imageBuffer, filename);
    if (metadataResult.suspicious) {
      flags.push(...metadataResult.flags);
      maxConfidence = Math.max(maxConfidence, metadataResult.confidence);
    }

    // Check image content (simplified - in production use ML models)
    const contentResult = await this.analyzeImageContent(imageBuffer);
    if (contentResult.inappropriate) {
      flags.push(...contentResult.flags);
      maxConfidence = Math.max(maxConfidence, contentResult.confidence);
    }

    // Determine action
    const action = this.determineAction(maxConfidence);
    actions.push({
      action,
      reason: this.getActionReason(flags, maxConfidence),
      confidence: maxConfidence
    });

    return {
      appropriate: flags.length === 0,
      flags,
      confidence: maxConfidence,
      scanId,
      moderationActions: actions
    };
  }

  private async checkImageMetadata(imageBuffer: Buffer, filename: string): Promise<{
    suspicious: boolean;
    flags: string[];
    confidence: number;
  }> {
    const flags: string[] = [];
    let confidence = 0;

    // Check file size (very large files might be suspicious)
    if (imageBuffer.length > 10 * 1024 * 1024) { // 10MB
      flags.push('large_file_size');
      confidence = Math.max(confidence, 0.3);
    }

    // Check filename for suspicious patterns
    const suspiciousPatterns = [
      /\.(exe|bat|cmd|scr)$/i,
      /script/i,
      /malware/i
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(filename)) {
        flags.push('suspicious_filename');
        confidence = Math.max(confidence, 0.7);
        break;
      }
    }

    return {
      suspicious: flags.length > 0,
      flags,
      confidence
    };
  }

  private async analyzeImageContent(imageBuffer: Buffer): Promise<{
    inappropriate: boolean;
    flags: string[];
    confidence: number;
  }> {
    // Simplified content analysis - in production, use ML models like AWS Rekognition
    const flags: string[] = [];
    let confidence = 0;

    // Basic checks based on image properties
    try {
      // Check if image is too small (might be tracking pixel)
      if (imageBuffer.length < 100) {
        flags.push('suspicious_small_image');
        confidence = Math.max(confidence, 0.5);
      }

      // In a real implementation, this would use computer vision APIs
      // For now, we'll do basic heuristics
      
      // Check for common inappropriate image signatures (placeholder)
      const suspiciousSignatures = [
        Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), // JPEG with specific markers
      ];

      // This is a very basic check - real implementation would use ML
      for (const signature of suspiciousSignatures) {
        if (imageBuffer.includes(signature)) {
          // Additional analysis would be needed here
          break;
        }
      }

    } catch (error) {
      flags.push('analysis_error');
      confidence = Math.max(confidence, 0.3);
    }

    return {
      inappropriate: flags.length > 0,
      flags,
      confidence
    };
  }

  private determineAction(confidence: number): 'block' | 'flag' | 'review' | 'allow' {
    if (confidence >= this.config.autoBlockThreshold) {
      return 'block';
    } else if (confidence >= this.config.reviewQueueThreshold) {
      return 'review';
    } else if (confidence > 0) {
      return 'flag';
    } else {
      return 'allow';
    }
  }

  private getActionReason(flags: string[], confidence: number): string {
    if (flags.length === 0) {
      return 'Image appears appropriate';
    }

    return `Image flagged: ${flags.join(', ')} (confidence: ${confidence.toFixed(2)})`;
  }

  updateConfig(config: ContentModerationConfig): void {
    this.config = config;
  }
}

/**
 * Video moderation engine
 */
class VideoModerationEngine {
  private config: ContentModerationConfig;

  constructor(config: ContentModerationConfig) {
    this.config = config;
  }

  async moderate(
    videoBuffer: Buffer,
    filename: string,
    context: ModerationContext,
    scanId: string
  ): Promise<ContentScanResult> {
    const flags: string[] = [];
    const actions: ModerationAction[] = [];
    let maxConfidence = 0;

    // Check video metadata
    const metadataResult = await this.checkVideoMetadata(videoBuffer, filename);
    if (metadataResult.suspicious) {
      flags.push(...metadataResult.flags);
      maxConfidence = Math.max(maxConfidence, metadataResult.confidence);
    }

    // Basic video content analysis
    const contentResult = await this.analyzeVideoContent(videoBuffer);
    if (contentResult.inappropriate) {
      flags.push(...contentResult.flags);
      maxConfidence = Math.max(maxConfidence, contentResult.confidence);
    }

    // Determine action
    const action = this.determineAction(maxConfidence);
    actions.push({
      action,
      reason: this.getActionReason(flags, maxConfidence),
      confidence: maxConfidence
    });

    return {
      appropriate: flags.length === 0,
      flags,
      confidence: maxConfidence,
      scanId,
      moderationActions: actions
    };
  }

  private async checkVideoMetadata(videoBuffer: Buffer, filename: string): Promise<{
    suspicious: boolean;
    flags: string[];
    confidence: number;
  }> {
    const flags: string[] = [];
    let confidence = 0;

    // Check file size (very large videos might be suspicious)
    if (videoBuffer.length > 100 * 1024 * 1024) { // 100MB
      flags.push('large_video_file');
      confidence = Math.max(confidence, 0.2);
    }

    // Check for video format spoofing
    const videoSignatures = [
      { format: 'mp4', signature: Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]) },
      { format: 'avi', signature: Buffer.from([0x52, 0x49, 0x46, 0x46]) }
    ];

    let validFormat = false;
    for (const { format, signature } of videoSignatures) {
      if (videoBuffer.subarray(0, signature.length).equals(signature)) {
        validFormat = true;
        break;
      }
    }

    if (!validFormat) {
      flags.push('invalid_video_format');
      confidence = Math.max(confidence, 0.6);
    }

    return {
      suspicious: flags.length > 0,
      flags,
      confidence
    };
  }

  private async analyzeVideoContent(videoBuffer: Buffer): Promise<{
    inappropriate: boolean;
    flags: string[];
    confidence: number;
  }> {
    // Simplified video analysis - in production, use video analysis APIs
    const flags: string[] = [];
    let confidence = 0;

    try {
      // Basic checks
      if (videoBuffer.length < 1000) {
        flags.push('suspicious_small_video');
        confidence = Math.max(confidence, 0.4);
      }

      // In a real implementation, this would:
      // 1. Extract frames from video
      // 2. Analyze frames for inappropriate content
      // 3. Analyze audio track for inappropriate content
      // 4. Check video duration and other metadata

    } catch (error) {
      flags.push('video_analysis_error');
      confidence = Math.max(confidence, 0.3);
    }

    return {
      inappropriate: flags.length > 0,
      flags,
      confidence
    };
  }

  private determineAction(confidence: number): 'block' | 'flag' | 'review' | 'allow' {
    if (confidence >= this.config.autoBlockThreshold) {
      return 'block';
    } else if (confidence >= this.config.reviewQueueThreshold) {
      return 'review';
    } else if (confidence > 0) {
      return 'flag';
    } else {
      return 'allow';
    }
  }

  private getActionReason(flags: string[], confidence: number): string {
    if (flags.length === 0) {
      return 'Video appears appropriate';
    }

    return `Video flagged: ${flags.join(', ')} (confidence: ${confidence.toFixed(2)})`;
  }

  updateConfig(config: ContentModerationConfig): void {
    this.config = config;
  }
}