// Pattern detection interfaces
export interface PatternDetector {
  checkIntent(message: string): IntentResult;
  checkContact(message: string): ContactResult[];
  checkObfuscation(message: string): ObfuscationResult;
  analyzeMessageMetadata(message: string): MessageMetadata;
}

export interface IntentResult {
  detected: boolean;
  patterns: string[];
  confidence: number;
  category: 'REQUEST_CONTACT' | 'OFFER_CONTACT' | 'PLATFORM_SWITCH';
}

export interface ContactResult {
  type: 'phone' | 'email' | 'social' | 'obfuscated';
  pattern: string;
  matches: string[];
  confidence: number;
  obfuscationLevel: 'none' | 'low' | 'medium' | 'high';
}

export interface ObfuscationResult {
  detected: boolean;
  type: 'spacing' | 'substitution' | 'phonetic' | 'symbols' | 'mixed';
  originalPattern: string;
  deobfuscatedText: string;
  confidence: number;
}

export interface MessageMetadata {
  length: number;
  wordCount: number;
  hasNumbers: boolean;
  hasSymbols: boolean;
  hasUrls: boolean;
  symbolDensity: number;
  complexity: number;
}