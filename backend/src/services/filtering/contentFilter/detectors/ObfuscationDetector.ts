export interface ObfuscationResult {
  detected: boolean;
  type: 'word_substitution' | 'phonetic_spelling' | 'split_message' | 'unicode_separation' | 'reverse_psychology' | 'none';
  confidence: number;
  originalText?: string;
  deobfuscatedText?: string;
  patterns: string[];
}

export interface SplitMessageAnalysis {
  hasSplitPattern: boolean;
  splitType: 'contact_info' | 'intent_continuation' | 'none';
  confidence: number;
  reconstructedMessage?: string;
}

export class ObfuscationDetector {
  private wordToNumberMap: Map<string, string> = new Map();
  private phoneticMap: Map<string, string> = new Map();
  private unicodeNumberMap: Map<string, string> = new Map();

  constructor() {
    this.initializeWordToNumberMap();
    this.initializePhoneticMap();
    this.initializeUnicodeMap();
  }

  private initializeWordToNumberMap(): void {
    this.wordToNumberMap = new Map([
      ['zero', '0'], ['one', '1'], ['two', '2'], ['three', '3'], ['four', '4'],
      ['five', '5'], ['six', '6'], ['seven', '7'], ['eight', '8'], ['nine', '9'],
      ['oh', '0'], ['won', '1'], ['to', '2'], ['too', '2'], ['tree', '3'], 
      ['for', '4'], ['fore', '4'], ['ate', '8'], ['nite', '9']
    ]);
  }

  private initializePhoneticMap(): void {
    this.phoneticMap = new Map([
      ['nyne', '9'], ['ate', '8'], ['sevn', '7'], ['siks', '6'], ['fyve', '5'],
      ['for', '4'], ['tre', '3'], ['too', '2'], ['won', '1'], ['zro', '0'],
      ['nien', '9'], ['ait', '8'], ['sevin', '7'], ['sik', '6'], ['fiv', '5'],
      ['fo', '4'], ['thre', '3'], ['tu', '2'], ['wun', '1'], ['zer', '0']
    ]);
  }

  private initializeUnicodeMap(): void {
    this.unicodeNumberMap = new Map([
      ['0️⃣', '0'], ['1️⃣', '1'], ['2️⃣', '2'], ['3️⃣', '3'], ['4️⃣', '4'],
      ['5️⃣', '5'], ['6️⃣', '6'], ['7️⃣', '7'], ['8️⃣', '8'], ['9️⃣', '9']
    ]);
  }

  public detectWordSubstitution(message: string): ObfuscationResult {
    const patterns: string[] = [];
    let deobfuscatedText = message.toLowerCase();
    let hasSubstitution = false;

    // Check for number words
    const numberWordPattern = /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|oh|won|to|too|tree|for|fore|ate|nite)\b/gi;
    const numberWordMatches = message.match(numberWordPattern);

    if (numberWordMatches && numberWordMatches.length >= 3) {
      patterns.push('number_words');
      hasSubstitution = true;

      // Convert words to numbers
      for (const [word, number] of this.wordToNumberMap) {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        deobfuscatedText = deobfuscatedText.replace(regex, number);
      }
    }

    // Check for "at" and "dot" substitutions in emails
    const emailSubstitutionPattern = /\b\w+\s+at\s+\w+\s+dot\s+\w+\b/gi;
    if (emailSubstitutionPattern.test(message)) {
      patterns.push('email_word_substitution');
      hasSubstitution = true;
      deobfuscatedText = deobfuscatedText.replace(/\bat\b/gi, '@').replace(/\bdot\b/gi, '.');
    }

    // Calculate confidence based on pattern strength
    let confidence = 0;
    if (numberWordMatches && numberWordMatches.length >= 5) {
      confidence = 0.9;
    } else if (numberWordMatches && numberWordMatches.length >= 3) {
      confidence = 0.7;
    } else if (emailSubstitutionPattern.test(message)) {
      confidence = 0.8;
    }

    return {
      detected: hasSubstitution,
      type: hasSubstitution ? 'word_substitution' : 'none',
      confidence,
      originalText: message,
      deobfuscatedText: hasSubstitution ? deobfuscatedText : undefined,
      patterns
    };
  }

  public detectPhoneticSpelling(message: string): ObfuscationResult {
    const patterns: string[] = [];
    let deobfuscatedText = message.toLowerCase();
    let hasPhonetic = false;

    // Check for phonetic number spellings
    const phoneticPattern = /\b(?:nyne|ate|sevn|siks|fyve|for|tre|too|won|zro|nien|ait|sevin|sik|fiv|fo|thre|tu|wun|zer)\b/gi;
    const phoneticMatches = message.match(phoneticPattern);

    if (phoneticMatches && phoneticMatches.length >= 3) {
      patterns.push('phonetic_numbers');
      hasPhonetic = true;

      // Convert phonetic spellings to numbers
      for (const [phonetic, number] of this.phoneticMap) {
        const regex = new RegExp(`\\b${phonetic}\\b`, 'gi');
        deobfuscatedText = deobfuscatedText.replace(regex, number);
      }
    }

    // Check for intentional misspellings of common words
    const misspellingPatterns = [
      { pattern: /\bnumbr\b/gi, replacement: 'number' },
      { pattern: /\bfone\b/gi, replacement: 'phone' },
      { pattern: /\bcal\b/gi, replacement: 'call' },
      { pattern: /\btxt\b/gi, replacement: 'text' },
      { pattern: /\bmsg\b/gi, replacement: 'message' }
    ];

    for (const { pattern, replacement } of misspellingPatterns) {
      if (pattern.test(message)) {
        patterns.push('intentional_misspelling');
        hasPhonetic = true;
        deobfuscatedText = deobfuscatedText.replace(pattern, replacement);
      }
    }

    // Calculate confidence
    let confidence = 0;
    if (phoneticMatches && phoneticMatches.length >= 5) {
      confidence = 0.85;
    } else if (phoneticMatches && phoneticMatches.length >= 3) {
      confidence = 0.65;
    } else if (patterns.includes('intentional_misspelling')) {
      confidence = 0.5;
    }

    return {
      detected: hasPhonetic,
      type: hasPhonetic ? 'phonetic_spelling' : 'none',
      confidence,
      originalText: message,
      deobfuscatedText: hasPhonetic ? deobfuscatedText : undefined,
      patterns
    };
  }

  public detectUnicodeObfuscation(message: string): ObfuscationResult {
    const patterns: string[] = [];
    let deobfuscatedText = message;
    let hasUnicode = false;

    // Check for emoji numbers
    const emojiNumberPattern = /[0-9]️⃣/g;
    const emojiMatches = message.match(emojiNumberPattern);

    if (emojiMatches && emojiMatches.length >= 3) {
      patterns.push('emoji_numbers');
      hasUnicode = true;

      // Convert emoji numbers to regular numbers
      for (const [emoji, number] of this.unicodeNumberMap) {
        deobfuscatedText = deobfuscatedText.replace(new RegExp(emoji, 'g'), number);
      }
    }

    // Check for other Unicode obfuscation techniques
    const unicodeSpacingPattern = /\d[\u200B-\u200D\uFEFF]\d/g;
    if (unicodeSpacingPattern.test(message)) {
      patterns.push('unicode_spacing');
      hasUnicode = true;
      deobfuscatedText = deobfuscatedText.replace(/[\u200B-\u200D\uFEFF]/g, '');
    }

    // Calculate confidence
    let confidence = 0;
    if (emojiMatches && emojiMatches.length >= 5) {
      confidence = 0.9;
    } else if (emojiMatches && emojiMatches.length >= 3) {
      confidence = 0.7;
    } else if (patterns.includes('unicode_spacing')) {
      confidence = 0.8;
    }

    return {
      detected: hasUnicode,
      type: hasUnicode ? 'unicode_separation' : 'none',
      confidence,
      originalText: message,
      deobfuscatedText: hasUnicode ? deobfuscatedText : undefined,
      patterns
    };
  }

  public detectReversePsychology(message: string): ObfuscationResult {
    const patterns: string[] = [];
    let confidence = 0;

    // Check for reverse psychology patterns
    const reversePsychologyPatterns = [
      { pattern: /don'?t\s+(?:call|text|message|contact)\s+me\s+at\s+\d+/gi, confidence: 0.9 },
      { pattern: /(?:ignore|don'?t\s+use)\s+this\s+number\s*:?\s*\d+/gi, confidence: 0.85 },
      { pattern: /this\s+isn'?t\s+my\s+(?:number|phone)\s*:?\s*\d+/gi, confidence: 0.8 },
      { pattern: /don'?t\s+(?:add|follow)\s+me\s+(?:on|at)\s+@?\w+/gi, confidence: 0.75 }
    ];

    for (const { pattern, confidence: patternConfidence } of reversePsychologyPatterns) {
      if (pattern.test(message)) {
        patterns.push('reverse_psychology');
        confidence = Math.max(confidence, patternConfidence);
      }
    }

    return {
      detected: patterns.length > 0,
      type: patterns.length > 0 ? 'reverse_psychology' : 'none',
      confidence,
      originalText: message,
      patterns
    };
  }

  public analyzeSplitMessage(currentMessage: string, previousMessages: string[] = []): SplitMessageAnalysis {
    // Combine current message with recent previous messages for analysis
    const combinedText = [...previousMessages.slice(-3), currentMessage].join(' ');
    
    // Check for split contact information patterns
    const splitPatterns = [
      {
        pattern: /(?:my\s+number\s+is|call\s+me\s+at|text\s+me)\s*$/i,
        followupPattern: /^\s*\d{10,}/,
        type: 'contact_info' as const,
        confidence: 0.9
      },
      {
        pattern: /(?:find\s+me\s+on|add\s+me\s+on|my\s+insta\s+is)\s*$/i,
        followupPattern: /^\s*@?\w+/,
        type: 'contact_info' as const,
        confidence: 0.85
      },
      {
        pattern: /(?:email\s+me\s+at|my\s+email\s+is)\s*$/i,
        followupPattern: /^\s*\w+@\w+/,
        type: 'contact_info' as const,
        confidence: 0.9
      }
    ];

    let hasSplitPattern = false;
    let splitType: 'contact_info' | 'intent_continuation' | 'none' = 'none';
    let confidence = 0;
    let reconstructedMessage = '';

    // Check if current message completes a split pattern
    if (previousMessages.length > 0) {
      const lastMessage = previousMessages[previousMessages.length - 1];
      
      for (const { pattern, followupPattern, type, confidence: patternConfidence } of splitPatterns) {
        if (pattern.test(lastMessage) && followupPattern.test(currentMessage)) {
          hasSplitPattern = true;
          splitType = type;
          confidence = patternConfidence;
          reconstructedMessage = `${lastMessage.trim()} ${currentMessage.trim()}`;
          break;
        }
      }
    }

    // Check for distributed number sharing (numbers split across messages)
    if (!hasSplitPattern && previousMessages.length > 0) {
      const numberPattern = /\d+/g;
      const allNumbers = combinedText.match(numberPattern) || [];
      const combinedNumbers = allNumbers.join('');
      
      if (combinedNumbers.length >= 10 && /^\d{10,15}$/.test(combinedNumbers)) {
        hasSplitPattern = true;
        splitType = 'contact_info';
        confidence = 0.8;
        reconstructedMessage = combinedText;
      }
    }

    return {
      hasSplitPattern,
      splitType,
      confidence,
      reconstructedMessage: hasSplitPattern ? reconstructedMessage : undefined
    };
  }

  public detectSpacedNumbers(message: string): ObfuscationResult {
    const patterns: string[] = [];
    let confidence = 0;

    // Check for spaced numbers (10+ digits with spaces)
    const spacedNumberPattern = /\b\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\s+\d\b/g;
    if (spacedNumberPattern.test(message)) {
      patterns.push('spaced_numbers');
      confidence = 0.8;
    }

    return {
      detected: patterns.length > 0,
      type: patterns.length > 0 ? 'word_substitution' : 'none',
      confidence,
      originalText: message,
      deobfuscatedText: patterns.length > 0 ? message.replace(/\s+/g, '') : undefined,
      patterns
    };
  }

  public comprehensiveObfuscationAnalysis(message: string, previousMessages: string[] = []): ObfuscationResult {
    const allResults = [
      this.detectWordSubstitution(message),
      this.detectPhoneticSpelling(message),
      this.detectUnicodeObfuscation(message),
      this.detectReversePsychology(message),
      this.detectSpacedNumbers(message)
    ];

    // Also check split message analysis
    const splitAnalysis = this.analyzeSplitMessage(message, previousMessages);
    
    // Find the result with highest confidence
    const bestResult = allResults.reduce((best, current) => 
      current.confidence > best.confidence ? current : best
    );

    // If split message analysis has higher confidence, use that
    if (splitAnalysis.hasSplitPattern && splitAnalysis.confidence > bestResult.confidence) {
      return {
        detected: true,
        type: 'split_message',
        confidence: splitAnalysis.confidence,
        originalText: message,
        deobfuscatedText: splitAnalysis.reconstructedMessage,
        patterns: ['split_message_pattern']
      };
    }

    // Combine all detected patterns
    const allPatterns = allResults.flatMap(result => result.patterns);
    
    return {
      detected: bestResult.detected,
      type: bestResult.type,
      confidence: bestResult.confidence,
      originalText: message,
      deobfuscatedText: bestResult.deobfuscatedText,
      patterns: allPatterns
    };
  }
}