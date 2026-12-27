export interface IntentResult {
  detected: boolean;
  patterns: string[];
  confidence: number;
  category: 'REQUEST_CONTACT' | 'OFFER_CONTACT' | 'PLATFORM_SWITCH' | 'NONE';
}

export interface ContactResult {
  type: 'phone' | 'email' | 'social' | 'obfuscated';
  pattern: string;
  matches: string[];
  confidence: number;
  obfuscationLevel: 'none' | 'low' | 'medium' | 'high';
}

export interface MessageMetadata {
  messageLength: number;
  wordCount: number;
  hasNumbers: boolean;
  hasSymbols: boolean;
  hasUrls: boolean;
  symbolDensity: number;
  complexity: number;
}

export class PatternDetector {
  private intentPatterns: Map<string, { regex: RegExp; category: string; confidence: number }> = new Map();
  private contactPatterns: Map<string, { regex: RegExp; type: string; confidence: number }> = new Map();

  constructor() {
    this.initializeIntentPatterns();
    this.initializeContactPatterns();
  }

  private initializeIntentPatterns(): void {
    this.intentPatterns = new Map([
      // Request contact patterns
      ['request_number_1', {
        regex: /(?:can|may)\s+i\s+(?:get|have|know)\s+your\s+(?:number|phone|contact)/i,
        category: 'REQUEST_CONTACT',
        confidence: 0.9
      }],
      ['request_number_2', {
        regex: /(?:give|send|share|dm)\s+me\s+your\s+(?:number|phone|contact|email)/i,
        category: 'REQUEST_CONTACT',
        confidence: 0.9
      }],
      ['request_number_3', {
        regex: /what'?s\s+your\s+(?:number|phone|contact|email)/i,
        category: 'REQUEST_CONTACT',
        confidence: 0.9
      }],
      ['request_social_1', {
        regex: /(?:can|may)\s+i\s+(?:get|have|know)\s+your\s+(?:insta|instagram|snap|snapchat|facebook|whatsapp|telegram)/i,
        category: 'REQUEST_CONTACT',
        confidence: 0.85
      }],
      ['request_social_2', {
        regex: /(?:add|follow)\s+me\s+on\s+(?:instagram|facebook|snap|snapchat|twitter|whatsapp|telegram)/i,
        category: 'REQUEST_CONTACT',
        confidence: 0.8
      }],
      ['request_social_3', {
        regex: /(?:give|send|share)\s+me\s+your\s+(?:insta|instagram|snap|snapchat|facebook|whatsapp|telegram)/i,
        category: 'REQUEST_CONTACT',
        confidence: 0.85
      }],

      // Offer contact patterns
      ['offer_contact_1', {
        regex: /(?:my|here'?s|here\s+is)\s+(?:number|phone|contact|email)/i,
        category: 'OFFER_CONTACT',
        confidence: 0.95
      }],
      ['offer_social_1', {
        regex: /(?:my|here'?s|here\s+is)\s+(?:insta|instagram|snap|snapchat|facebook|whatsapp|telegram)/i,
        category: 'OFFER_CONTACT',
        confidence: 0.9
      }],

      // Platform switch patterns
      ['platform_switch_1', {
        regex: /let'?s\s+(?:chat|talk|connect)\s+(?:on|outside|off)/i,
        category: 'PLATFORM_SWITCH',
        confidence: 0.8
      }],
      ['platform_switch_2', {
        regex: /(?:contact|reach|text|call|message)\s+me\s+(?:on|at|outside)/i,
        category: 'PLATFORM_SWITCH',
        confidence: 0.85
      }],
      ['platform_switch_3', {
        regex: /(?:move|take|continue)\s+(?:this|our|the)\s+(?:conversation|chat)\s+(?:to|on)/i,
        category: 'PLATFORM_SWITCH',
        confidence: 0.9
      }]
    ]);
  }

  private initializeContactPatterns(): void {
    this.contactPatterns = new Map([
      // Phone number patterns
      ['phone_standard', {
        regex: /\b\d{10,15}\b/g,
        type: 'phone',
        confidence: 0.8
      }],
      ['phone_formatted', {
        regex: /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
        type: 'phone',
        confidence: 0.9
      }],
      ['phone_international', {
        regex: /\+\d{1,3}[-.\s]?\d{3,4}[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g,
        type: 'phone',
        confidence: 0.95
      }],
      ['phone_spaced', {
        regex: /\b\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\b/g,
        type: 'phone',
        confidence: 0.7
      }],
      ['phone_symbol_separated', {
        regex: /\b\d[.-]\d[.-]\d[.-]\d[.-]\d[.-]\d[.-]\d[.-]\d[.-]\d[.-]\d\b/g,
        type: 'phone',
        confidence: 0.75
      }],

      // Email patterns
      ['email_standard', {
        regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
        type: 'email',
        confidence: 0.95
      }],
      ['email_spaced', {
        regex: /\b\w+\s+@\s+\w+\s+\.\s+\w+\b/g,
        type: 'email',
        confidence: 0.8
      }],
      ['email_word_substitution', {
        regex: /\b\w+\s+at\s+\w+\s+dot\s+\w+\b/g,
        type: 'email',
        confidence: 0.85
      }],
      ['email_bracket_obfuscation', {
        regex: /\b\w+\[at\]\w+\[dot\]\w+\b/g,
        type: 'email',
        confidence: 0.9
      }],

      // Social media patterns
      ['social_handle', {
        regex: /@[\w.]+/g,
        type: 'social',
        confidence: 0.7
      }],
      ['social_platform_specific', {
        regex: /(?:instagram|insta|ig|facebook|fb|snap|snapchat|twitter|tiktok):\s*[\w.]+/gi,
        type: 'social',
        confidence: 0.85
      }],
      ['social_casual', {
        regex: /(?:i'?m\s+on|find\s+me\s+on|my)\s+(?:instagram|insta|facebook|snap|snapchat|tiktok)\s+(?:is|as)\s+[\w.]+/gi,
        type: 'social',
        confidence: 0.8
      }],

      // Obfuscated patterns
      ['obfuscated_random_string', {
        regex: /\b[a-zA-Z0-9]{15,}\b/g,
        type: 'obfuscated',
        confidence: 0.4
      }],
      ['obfuscated_coded_language', {
        regex: /hit\s+me\s+up\s+on\s+the\s+gram\s+at\s+[\w.]+/gi,
        type: 'obfuscated',
        confidence: 0.7
      }]
    ]);
  }

  public checkIntent(message: string): IntentResult {
    const detectedPatterns: string[] = [];
    let maxConfidence = 0;
    let category: 'REQUEST_CONTACT' | 'OFFER_CONTACT' | 'PLATFORM_SWITCH' | 'NONE' = 'NONE';

    for (const [patternName, pattern] of this.intentPatterns) {
      if (pattern.regex.test(message)) {
        detectedPatterns.push(patternName);
        if (pattern.confidence > maxConfidence) {
          maxConfidence = pattern.confidence;
          category = pattern.category as 'REQUEST_CONTACT' | 'OFFER_CONTACT' | 'PLATFORM_SWITCH';
        }
      }
    }

    return {
      detected: detectedPatterns.length > 0,
      patterns: detectedPatterns,
      confidence: maxConfidence,
      category
    };
  }

  public checkContact(message: string): ContactResult[] {
    const results: ContactResult[] = [];

    for (const [patternName, pattern] of this.contactPatterns) {
      const matches = Array.from(message.matchAll(pattern.regex));

      if (matches.length > 0) {
        const matchStrings = matches.map(match => match[0]);

        // Determine obfuscation level
        let obfuscationLevel: 'none' | 'low' | 'medium' | 'high' = 'none';
        if (patternName.includes('spaced')) {
          obfuscationLevel = 'low';
        } else if (patternName.includes('symbol') || patternName.includes('word_substitution')) {
          obfuscationLevel = 'medium';
        } else if (patternName.includes('obfuscated')) {
          obfuscationLevel = 'high';
        }

        results.push({
          type: pattern.type as 'phone' | 'email' | 'social' | 'obfuscated',
          pattern: patternName,
          matches: matchStrings,
          confidence: pattern.confidence,
          obfuscationLevel
        });
      }
    }

    return results;
  }

  public checkObfuscation(message: string): {
    confidence: number; detected: boolean; level: 'none' | 'low' | 'medium' | 'high'; patterns: string[]
  } {
    const obfuscationPatterns: string[] = [];
    let maxLevel: 'none' | 'low' | 'medium' | 'high' = 'none';
    let confidence = 0;

    // Check for spaced numbers (low obfuscation)
    if (/\b\d\s+\d\s+\d\s+\d\s+\d/.test(message)) {
      obfuscationPatterns.push('spaced_numbers');
      maxLevel = 'low';
      confidence = Math.max(confidence, 0.4);
    }

    // Check for symbol separation (medium obfuscation)
    if (/\b\d[.-]\d[.-]\d[.-]\d[.-]\d/.test(message)) {
      obfuscationPatterns.push('symbol_separation');
      maxLevel = 'medium';
      confidence = Math.max(confidence, 0.6);
    }

    // Check for word substitution (medium obfuscation)
    if (/\bat\b.*\bdot\b/i.test(message)) {
      obfuscationPatterns.push('word_substitution');
      maxLevel = 'medium';
      confidence = Math.max(confidence, 0.7);
    }

    // Check for random strings (high obfuscation)
    if (/\b[a-zA-Z0-9]{15,}\b/.test(message)) {
      obfuscationPatterns.push('random_string');
      maxLevel = 'high';
      confidence = Math.max(confidence, 0.8);
    }

    return {
      detected: obfuscationPatterns.length > 0,
      level: maxLevel,
      patterns: obfuscationPatterns,
      confidence
    };
  }

  public analyzeMessageMetadata(message: string): MessageMetadata {
    const messageLength = message.length;
    const words = message.trim().split(/\s+/);
    const wordCount = words.length;

    const hasNumbers = /\d/.test(message);
    const hasSymbols = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(message);
    const hasUrls = /https?:\/\/[^\s]+/.test(message);

    // Calculate symbol density
    const symbolCount = (message.match(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/g) || []).length;
    const symbolDensity = messageLength > 0 ? symbolCount / messageLength : 0;

    // Calculate complexity score (0-100)
    let complexity = 0;
    complexity += Math.min(wordCount * 2, 20); // Word count contribution (max 20)
    complexity += Math.min(symbolDensity * 100, 30); // Symbol density contribution (max 30)
    complexity += hasNumbers ? 15 : 0; // Numbers contribution
    complexity += hasUrls ? 20 : 0; // URLs contribution
    complexity += Math.min(messageLength / 10, 15); // Length contribution (max 15)

    return {
      messageLength,
      wordCount,
      hasNumbers,
      hasSymbols,
      hasUrls,
      symbolDensity,
      complexity: Math.min(complexity, 100)
    };
  }
}