/**
 * Enhanced Pattern Detection System
 * Advanced pattern matching with evasion detection and context awareness
 */

export interface PatternMatch {
  pattern: string;
  match: string;
  confidence: number;
  type: 'PHONE' | 'EMAIL' | 'SOCIAL_HANDLE' | 'SOCIAL_URL' | 'INTENT' | 'OBFUSCATION';
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  position: { start: number; end: number };
}

export class EnhancedPatternDetector {
  
  /**
   * Advanced phone number detection with multiple formats and obfuscation resistance
   */
  detectPhoneNumbers(message: string): PatternMatch[] {
    const matches: PatternMatch[] = [];
    
    const phonePatterns = [
      // Standard formats
      {
        pattern: /\b\d{10,15}\b/g,
        type: 'PHONE' as const,
        confidence: 0.8,
        severity: 'HIGH' as const,
        description: 'Basic phone number'
      },
      {
        pattern: /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
        type: 'PHONE' as const,
        confidence: 0.9,
        severity: 'HIGH' as const,
        description: 'US phone format'
      },
      {
        pattern: /\(\d{3}\)\s?\d{3}[-.\s]?\d{4}/g,
        type: 'PHONE' as const,
        confidence: 0.95,
        severity: 'HIGH' as const,
        description: 'Phone with parentheses'
      },
      {
        pattern: /\+1[-.\s]?\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/g,
        type: 'PHONE' as const,
        confidence: 0.95,
        severity: 'HIGH' as const,
        description: 'International US format'
      },
      
      // Obfuscation patterns
      {
        pattern: /\b\d(\s+\d){9,14}\b/g,
        type: 'OBFUSCATION' as const,
        confidence: 0.7,
        severity: 'MEDIUM' as const,
        description: 'Spaced number obfuscation'
      },
      {
        pattern: /\b\d([-._]\s*\d){9,14}\b/g,
        type: 'OBFUSCATION' as const,
        confidence: 0.75,
        severity: 'MEDIUM' as const,
        description: 'Punctuated number obfuscation'
      },
      
      // Written numbers (basic detection)
      {
        pattern: /(zero|one|two|three|four|five|six|seven|eight|nine)(\s+(zero|one|two|three|four|five|six|seven|eight|nine)){9,14}/gi,
        type: 'OBFUSCATION' as const,
        confidence: 0.6,
        severity: 'MEDIUM' as const,
        description: 'Written number obfuscation'
      }
    ];
    
    for (const patternDef of phonePatterns) {
      let match;
      while ((match = patternDef.pattern.exec(message)) !== null) {
        // Skip if it looks like an address or other non-phone number
        if (this.isLikelyAddress(match[0], message, match.index)) {
          continue;
        }
        
        matches.push({
          pattern: patternDef.description,
          match: match[0],
          confidence: patternDef.confidence,
          type: patternDef.type,
          severity: patternDef.severity,
          position: { start: match.index, end: match.index + match[0].length }
        });
      }
    }
    
    return matches;
  }

  /**
   * Detect email addresses
   */
  detectEmails(message: string): PatternMatch[] {
    const matches: PatternMatch[] = [];
    
    const emailPattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
    let match;
    
    while ((match = emailPattern.exec(message)) !== null) {
      matches.push({
        pattern: 'Email address',
        match: match[0],
        confidence: 0.95,
        type: 'EMAIL',
        severity: 'HIGH',
        position: { start: match.index, end: match.index + match[0].length }
      });
    }
    
    return matches;
  }

  /**
   * Detect social media handles and URLs
   */
  detectSocialMedia(message: string): PatternMatch[] {
    const matches: PatternMatch[] = [];
    
    const socialPatterns = [
      // Social media handles
      {
        pattern: /@\w+/g,
        type: 'SOCIAL_HANDLE' as const,
        confidence: 0.8,
        severity: 'MEDIUM' as const,
        description: 'Social media handle'
      },
      
      // Platform-specific URLs
      {
        pattern: /instagram\.com\/\w+/gi,
        type: 'SOCIAL_URL' as const,
        confidence: 0.95,
        severity: 'HIGH' as const,
        description: 'Instagram URL'
      },
      {
        pattern: /tiktok\.com\/@?\w+/gi,
        type: 'SOCIAL_URL' as const,
        confidence: 0.95,
        severity: 'HIGH' as const,
        description: 'TikTok URL'
      },
      {
        pattern: /snapchat\.com\/add\/\w+/gi,
        type: 'SOCIAL_URL' as const,
        confidence: 0.95,
        severity: 'HIGH' as const,
        description: 'Snapchat URL'
      },
      
      // Platform mentions with usernames
      {
        pattern: /(instagram|insta)\s+(is\s+)?@?\w+/gi,
        type: 'SOCIAL_HANDLE' as const,
        confidence: 0.85,
        severity: 'HIGH' as const,
        description: 'Instagram username mention'
      },
      {
        pattern: /(snapchat|snap)\s+(is\s+)?@?\w+/gi,
        type: 'SOCIAL_HANDLE' as const,
        confidence: 0.85,
        severity: 'HIGH' as const,
        description: 'Snapchat username mention'
      },
      {
        pattern: /(tiktok|tt)\s+(is\s+)?@?\w+/gi,
        type: 'SOCIAL_HANDLE' as const,
        confidence: 0.85,
        severity: 'HIGH' as const,
        description: 'TikTok username mention'
      }
    ];
    
    for (const patternDef of socialPatterns) {
      let match;
      while ((match = patternDef.pattern.exec(message)) !== null) {
        matches.push({
          pattern: patternDef.description,
          match: match[0],
          confidence: patternDef.confidence,
          type: patternDef.type,
          severity: patternDef.severity,
          position: { start: match.index, end: match.index + match[0].length }
        });
      }
    }
    
    return matches;
  }

  /**
   * Detect contact sharing intent
   */
  detectContactIntent(message: string): PatternMatch[] {
    const matches: PatternMatch[] = [];
    
    const intentPatterns = [
      // Direct requests
      {
        pattern: /(can|may|could)\s+(i|we)\s+(get|have|know)\s+your\s+(number|phone|contact|email|insta|instagram|snap|snapchat)/gi,
        confidence: 0.9,
        severity: 'HIGH' as const,
        description: 'Direct contact request'
      },
      {
        pattern: /(give|send|share|dm)\s+me\s+your\s+(number|phone|contact|email|social|account|instagram|insta|snap|snapchat)/gi,
        confidence: 0.9,
        severity: 'HIGH' as const,
        description: 'Contact sharing request'
      },
      
      // Sharing own contact
      {
        pattern: /my\s+(number|phone|mobile|cell)\s+(is|:)/gi,
        confidence: 0.85,
        severity: 'HIGH' as const,
        description: 'Sharing own phone number'
      },
      {
        pattern: /my\s+(instagram|insta|snap|snapchat|tiktok|email)\s+(is|:)/gi,
        confidence: 0.85,
        severity: 'HIGH' as const,
        description: 'Sharing own social media'
      },
      
      // Action requests
      {
        pattern: /(call|text|message)\s+me(\s+at)?/gi,
        confidence: 0.8,
        severity: 'MEDIUM' as const,
        description: 'Call/text request'
      },
      {
        pattern: /(follow|add)\s+me\s+on\s+(instagram|snapchat|tiktok|twitter)/gi,
        confidence: 0.8,
        severity: 'MEDIUM' as const,
        description: 'Social media follow request'
      },
      {
        pattern: /(dm|message)\s+me\s+on/gi,
        confidence: 0.75,
        severity: 'MEDIUM' as const,
        description: 'Direct message request'
      }
    ];
    
    for (const patternDef of intentPatterns) {
      let match;
      while ((match = patternDef.pattern.exec(message)) !== null) {
        matches.push({
          pattern: patternDef.description,
          match: match[0],
          confidence: patternDef.confidence,
          type: 'INTENT',
          severity: patternDef.severity,
          position: { start: match.index, end: match.index + match[0].length }
        });
      }
    }
    
    return matches;
  }

  /**
   * Comprehensive pattern analysis
   */
  analyzeMessage(message: string): {
    matches: PatternMatch[];
    riskScore: number;
    shouldBlock: boolean;
    reasoning: string[];
  } {
    const allMatches: PatternMatch[] = [
      ...this.detectPhoneNumbers(message),
      ...this.detectEmails(message),
      ...this.detectSocialMedia(message),
      ...this.detectContactIntent(message)
    ];

    // Calculate risk score
    let riskScore = 0;
    const reasoning: string[] = [];

    // Group matches by type for scoring
    const matchesByType = allMatches.reduce((acc, match) => {
      if (!acc[match.type]) acc[match.type] = [];
      acc[match.type].push(match);
      return acc;
    }, {} as Record<string, PatternMatch[]>);

    // Scoring logic
    if (matchesByType.PHONE?.length > 0) {
      riskScore += 70;
      reasoning.push(`Phone number detected: ${matchesByType.PHONE[0].match}`);
    }

    if (matchesByType.EMAIL?.length > 0) {
      riskScore += 70;
      reasoning.push(`Email address detected: ${matchesByType.EMAIL[0].match}`);
    }

    if (matchesByType.SOCIAL_HANDLE?.length > 0 || matchesByType.SOCIAL_URL?.length > 0) {
      riskScore += 50;
      reasoning.push('Social media account sharing detected');
    }

    if (matchesByType.INTENT?.length > 0) {
      riskScore += 60;
      reasoning.push(`Contact sharing intent detected: ${matchesByType.INTENT[0].match}`);
    }

    if (matchesByType.OBFUSCATION?.length > 0) {
      riskScore += 40;
      reasoning.push('Obfuscation attempt detected');
    }

    // Bonus scoring for multiple violations
    const violationTypes = Object.keys(matchesByType).length;
    if (violationTypes > 1) {
      riskScore += violationTypes * 10;
      reasoning.push(`Multiple violation types detected (${violationTypes})`);
    }

    const shouldBlock = riskScore >= 60;

    return {
      matches: allMatches,
      riskScore: Math.min(100, riskScore),
      shouldBlock,
      reasoning
    };
  }

  /**
   * Check if a number match is likely an address rather than a phone number
   */
  private isLikelyAddress(match: string, fullMessage: string, position: number): boolean {
    const beforeMatch = fullMessage.substring(Math.max(0, position - 20), position).toLowerCase();
    const afterMatch = fullMessage.substring(position + match.length, position + match.length + 20).toLowerCase();
    
    const addressIndicators = [
      'street', 'st', 'avenue', 'ave', 'road', 'rd', 'boulevard', 'blvd',
      'lane', 'ln', 'drive', 'dr', 'court', 'ct', 'place', 'pl',
      'meet at', 'address', 'located at', 'building', 'apt', 'suite'
    ];
    
    const context = beforeMatch + ' ' + afterMatch;
    return addressIndicators.some(indicator => context.includes(indicator));
  }
}

export default EnhancedPatternDetector;