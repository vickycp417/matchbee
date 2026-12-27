import { FilterResult, Message, MessageAnalysisRequest } from './interfaces/DataInterfaces';
import { PatternDetector } from './PatternDetector';

/**
 * Applies deterministic contact-sharing checks before a message is persisted.
 * This is a privacy guard, not a complete abuse or content moderation system.
 */
export class ContentFilterService {
  private readonly patternDetector = new PatternDetector();

  async analyzeMessageWithFallback(request: MessageAnalysisRequest): Promise<FilterResult> {
    if (!request || typeof request.message !== 'string' || !request.message.trim()) {
      throw new Error('Message content is required for filtering');
    }

    const contactDetails = this.patternDetector.checkContact(request.message);
    const contactIntent = this.patternDetector.checkIntent(request.message);
    const detectedPatterns = [
      ...contactDetails.map((item) => item.pattern),
      ...contactIntent.patterns,
    ];
    const shouldBlock = contactDetails.length > 0 || contactIntent.detected;

    return {
      action: shouldBlock ? 'BLOCK' : 'ALLOW',
      shouldBlock,
      safe: !shouldBlock,
      score: shouldBlock ? Math.max(0.8, contactIntent.confidence) : 0,
      reason: shouldBlock ? 'Contact details and off-platform contact requests are restricted.' : undefined,
      detectedPatterns,
    };
  }

  async processFilterResult(result: FilterResult, _request: MessageAnalysisRequest): Promise<void> {
    if (result.shouldBlock) {
      console.info('[ContentFilter] Blocked a message matching a contact privacy rule');
    }
  }

  async analyzeConversation(messages: Message[]): Promise<FilterResult> {
    const results = await Promise.all(messages.map((item) => this.analyzeMessageWithFallback({
      message: item.message || item.content || '',
      messageType: item.messageType,
    })));
    const blocked = results.filter((item) => item.shouldBlock);
    return {
      action: blocked.length ? 'BLOCK' : 'ALLOW',
      shouldBlock: blocked.length > 0,
      safe: blocked.length === 0,
      score: blocked.length ? Math.max(...blocked.map((item) => item.score)) : 0,
      detectedPatterns: blocked.flatMap((item) => item.detectedPatterns),
    };
  }
}
