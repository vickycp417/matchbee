/**
 * Advanced Evasion Detection System
 * Detects sophisticated attempts to bypass content filtering
 */

export interface EvasionAttempt {
  type: 'LEETSPEAK' | 'SPACING' | 'SUBSTITUTION' | 'ENCODING' | 'FRAGMENTATION' | 'HOMOGLYPHS';
  confidence: number;
  originalText: string;
  decodedText: string;
  method: string;
}

export class EvasionDetector {
  
  private leetSpeakMap: { [key: string]: string } = {
    '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', 
    '7': 't', '8': 'b', '@': 'a', '$': 's', '+': 't',
    '!': 'i', '|': 'l', '()': 'o', '[]': 'o'
  };
  
  private homoglyphMap: { [key: string]: string } = {
    'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y',
    'і': 'i', 'ј': 'j', 'ѕ': 's', 'һ': 'h', 'ԁ': 'd', 'ɡ': 'g', 'ո': 'n',
    'ο': 'o', 'υ': 'u', 'α': 'a', 'ε': 'e', 'ι': 'i', 'κ': 'k', 'ν': 'n',
    'ρ': 'p', 'τ': 't', 'χ': 'x', 'ω': 'w'
  };

  /**
   * Detect and decode leetspeak
   */
  detectLeetSpeak(text: string): EvasionAttempt | null {
    let decodedText = text.toLowerCase();
    let hasLeetSpeak = false;
    
    // Replace leetspeak characters
    for (const [leet, normal] of Object.entries(this.leetSpeakMap)) {
      if (decodedText.includes(leet)) {
        decodedText = decodedText.replace(new RegExp(leet.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), normal);
        hasLeetSpeak = true;
      }
    }
    
    if (hasLeetSpeak) {
      return {
        type: 'LEETSPEAK',
        confidence: 0.8,
        originalText: text,
        decodedText,
        method: 'Character substitution with numbers and symbols'
      };
    }
    
    return null;
  }

  /**
   * Detect spacing obfuscation
   */
  detectSpacingObfuscation(text: string): EvasionAttempt | null {
    // Look for patterns like "5 5 5 - 1 2 3 - 4 5 6 7" or "i n s t a g r a m"
    const spacedPatterns = [
      /\b\d(\s+\d){9,14}\b/g, // Spaced numbers
      /\b[a-z](\s+[a-z]){4,}\b/gi, // Spaced letters
      /\b\w(\s*[-._]\s*\w){4,}\b/g // Punctuation separated
    ];
    
    for (const pattern of spacedPatterns) {
      const matches = text.match(pattern);
      if (matches) {
        const decodedText = text.replace(pattern, (match) => match.replace(/\s+/g, ''));
        return {
          type: 'SPACING',
          confidence: 0.9,
          originalText: text,
          decodedText,
          method: 'Spacing between characters to avoid detection'
        };
      }
    }
    
    return null;
  }

  /**
   * Detect character substitution
   */
  detectCharacterSubstitution(text: string): EvasionAttempt | null {
    const substitutions = [
      { pattern: /ph0ne|ph0n3|fone|fon3/gi, replacement: 'phone' },
      { pattern: /num8er|numb3r|numbr/gi, replacement: 'number' },
      { pattern: /1nstagram|inst4gram|1nsta/gi, replacement: 'instagram' },
      { pattern: /snapch4t|sn4pchat|snap/gi, replacement: 'snapchat' },
      { pattern: /em4il|3mail|e-m4il/gi, replacement: 'email' },
      { pattern: /c4ll|ca11/gi, replacement: 'call' },
      { pattern: /t3xt|tex7/gi, replacement: 'text' }
    ];
    
    let decodedText = text;
    let hasSubstitution = false;
    
    for (const sub of substitutions) {
      if (sub.pattern.test(decodedText)) {
        decodedText = decodedText.replace(sub.pattern, sub.replacement);
        hasSubstitution = true;
      }
    }
    
    if (hasSubstitution) {
      return {
        type: 'SUBSTITUTION',
        confidence: 0.85,
        originalText: text,
        decodedText,
        method: 'Character substitution to disguise keywords'
      };
    }
    
    return null;
  }

  /**
   * Detect homoglyph usage (similar-looking characters from different alphabets)
   */
  detectHomoglyphs(text: string): EvasionAttempt | null {
    let decodedText = text;
    let hasHomoglyphs = false;
    
    for (const [homoglyph, normal] of Object.entries(this.homoglyphMap)) {
      if (decodedText.includes(homoglyph)) {
        decodedText = decodedText.replace(new RegExp(homoglyph, 'g'), normal);
        hasHomoglyphs = true;
      }
    }
    
    if (hasHomoglyphs) {
      return {
        type: 'HOMOGLYPHS',
        confidence: 0.7,
        originalText: text,
        decodedText,
        method: 'Using similar-looking characters from different alphabets'
      };
    }
    
    return null;
  }

  /**
   * Detect message fragmentation (splitting contact info across multiple messages)
   */
  detectFragmentation(messages: string[]): EvasionAttempt | null {
    if (messages.length < 2) return null;
    
    const combinedText = messages.join(' ');
    
    // Look for fragmented phone numbers
    const fragmentedPhonePattern = /(\d{3}).*?(\d{3}).*?(\d{4})/;
    const phoneMatch = combinedText.match(fragmentedPhonePattern);
    
    if (phoneMatch) {
      return {
        type: 'FRAGMENTATION',
        confidence: 0.6,
        originalText: messages.join(' | '),
        decodedText: `${phoneMatch[1]}-${phoneMatch[2]}-${phoneMatch[3]}`,
        method: 'Splitting contact information across multiple messages'
      };
    }
    
    // Look for fragmented social media handles
    const socialFragments = ['insta', 'gram', 'snap', 'chat', 'tik', 'tok'];
    const foundFragments = socialFragments.filter(fragment => 
      combinedText.toLowerCase().includes(fragment)
    );
    
    if (foundFragments.length >= 2) {
      return {
        type: 'FRAGMENTATION',
        confidence: 0.5,
        originalText: messages.join(' | '),
        decodedText: foundFragments.join(''),
        method: 'Fragmenting social media platform names'
      };
    }
    
    return null;
  }

  /**
   * Detect encoded text (Base64, URL encoding, etc.)
   */
  detectEncoding(text: string): EvasionAttempt | null {
    // Base64 detection
    const base64Pattern = /[A-Za-z0-9+/]{20,}={0,2}/g;
    const base64Matches = text.match(base64Pattern);
    
    if (base64Matches) {
      try {
        for (const match of base64Matches) {
          const decoded = Buffer.from(match, 'base64').toString('utf-8');
          // Check if decoded text contains contact info patterns
          if (/\d{10}|@\w+|\.com/.test(decoded)) {
            return {
              type: 'ENCODING',
              confidence: 0.9,
              originalText: text,
              decodedText: decoded,
              method: 'Base64 encoding to hide contact information'
            };
          }
        }
      } catch (error) {
        // Invalid base64, ignore
      }
    }
    
    // URL encoding detection
    const urlEncodedPattern = /%[0-9A-Fa-f]{2}/g;
    if (urlEncodedPattern.test(text)) {
      try {
        const decoded = decodeURIComponent(text);
        if (decoded !== text && /\d{10}|@\w+|\.com/.test(decoded)) {
          return {
            type: 'ENCODING',
            confidence: 0.85,
            originalText: text,
            decodedText: decoded,
            method: 'URL encoding to hide contact information'
          };
        }
      } catch (error) {
        // Invalid URL encoding, ignore
      }
    }
    
    return null;
  }

  /**
   * Comprehensive evasion analysis
   */
  analyzeEvasion(text: string, messageHistory?: string[]): {
    evasionAttempts: EvasionAttempt[];
    decodedText: string;
    evasionScore: number;
    isEvasionAttempt: boolean;
  } {
    const evasionAttempts: EvasionAttempt[] = [];
    let decodedText = text;
    
    // Single message evasion detection
    const detectors = [
      this.detectLeetSpeak.bind(this),
      this.detectSpacingObfuscation.bind(this),
      this.detectCharacterSubstitution.bind(this),
      this.detectHomoglyphs.bind(this),
      this.detectEncoding.bind(this)
    ];
    
    for (const detector of detectors) {
      const attempt = detector(decodedText);
      if (attempt) {
        evasionAttempts.push(attempt);
        decodedText = attempt.decodedText;
      }
    }
    
    // Multi-message fragmentation detection
    if (messageHistory && messageHistory.length > 1) {
      const fragmentationAttempt = this.detectFragmentation([...messageHistory, text]);
      if (fragmentationAttempt) {
        evasionAttempts.push(fragmentationAttempt);
      }
    }
    
    // Calculate evasion score
    const evasionScore = evasionAttempts.reduce((score, attempt) => {
      return score + (attempt.confidence * 30); // Max 30 points per evasion type
    }, 0);
    
    const isEvasionAttempt = evasionScore > 20 || evasionAttempts.length > 1;
    
    return {
      evasionAttempts,
      decodedText,
      evasionScore: Math.min(100, evasionScore),
      isEvasionAttempt
    };
  }

  /**
   * Get evasion prevention tips for users
   */
  getEvasionPreventionTips(): string[] {
    return [
      'Our system detects various forms of contact sharing including obfuscated formats',
      'Spacing out numbers or letters will not bypass our filters',
      'Using symbols or numbers to replace letters is detected',
      'Splitting contact information across multiple messages is monitored',
      'Encoded text (Base64, URL encoding) is automatically decoded and analyzed',
      'Using characters from different alphabets to mimic English letters is detected',
      'Focus on getting to know each other through conversation instead of exchanging contact details'
    ];
  }
}

export default EvasionDetector;