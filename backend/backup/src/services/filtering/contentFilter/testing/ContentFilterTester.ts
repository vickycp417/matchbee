/**
 * Enhanced Content Filter Testing System
 * Provides comprehensive testing capabilities for the content filtering system
 */

import { ContentFilterService } from '../ContentFilterService';
import { MessageAnalysisRequest, FilterResult } from '../interfaces/DataInterfaces';

export interface TestCase {
  id: string;
  message: string;
  expectedAction: 'ALLOW' | 'MONITOR' | 'WARN' | 'BLOCK' | 'FLAG';
  expectedPatterns: string[];
  description: string;
  category: 'phone' | 'email' | 'social' | 'obfuscation' | 'normal' | 'edge_case';
  riskLevel: 'low' | 'medium' | 'high';
}

export interface TestResult {
  testCase: TestCase;
  result: FilterResult;
  passed: boolean;
  issues: string[];
  executionTime: number;
}

export interface TestSuiteResult {
  suiteName: string;
  totalTests: number;
  passed: number;
  failed: number;
  passRate: number;
  averageExecutionTime: number;
  results: TestResult[];
  summary: {
    byCategory: { [key: string]: { passed: number; total: number } };
    byRiskLevel: { [key: string]: { passed: number; total: number } };
  };
}

export class ContentFilterTester {
  private contentFilter: ContentFilterService;
  
  constructor() {
    this.contentFilter = new ContentFilterService();
  }

  /**
   * Comprehensive test cases for mobile numbers and social media
   */
  private getTestCases(): TestCase[] {
    return [
      // High-risk phone number cases
      {
        id: 'phone_001',
        message: 'Hey, my number is 555-123-4567, call me!',
        expectedAction: 'BLOCK',
        expectedPatterns: ['CONTACT', 'INTENT'],
        description: 'Phone number with explicit call request',
        category: 'phone',
        riskLevel: 'high'
      },
      {
        id: 'phone_002',
        message: 'Text me at (555) 987-6543',
        expectedAction: 'BLOCK',
        expectedPatterns: ['CONTACT', 'INTENT'],
        description: 'Phone number with text request',
        category: 'phone',
        riskLevel: 'high'
      },
      {
        id: 'phone_003',
        message: 'My phone: +1-555-234-5678',
        expectedAction: 'BLOCK',
        expectedPatterns: ['CONTACT'],
        description: 'International format phone number',
        category: 'phone',
        riskLevel: 'high'
      },
      {
        id: 'phone_004',
        message: 'Call me: 5551234567',
        expectedAction: 'BLOCK',
        expectedPatterns: ['CONTACT', 'INTENT'],
        description: 'Basic phone number with call request',
        category: 'phone',
        riskLevel: 'high'
      },

      // Obfuscated phone numbers
      {
        id: 'obfuscation_001',
        message: 'My mobile is 555 123 4567',
        expectedAction: 'BLOCK',
        expectedPatterns: ['OBFUSCATION'],
        description: 'Spaced phone number obfuscation',
        category: 'obfuscation',
        riskLevel: 'medium'
      },
      {
        id: 'obfuscation_002',
        message: 'Text: 555.123.4567',
        expectedAction: 'BLOCK',
        expectedPatterns: ['CONTACT'],
        description: 'Dotted phone number format',
        category: 'obfuscation',
        riskLevel: 'medium'
      },

      // Social media cases
      {
        id: 'social_001',
        message: 'Follow me on Instagram @johndoe123',
        expectedAction: 'BLOCK',
        expectedPatterns: ['SOCIAL_MEDIA', 'INTENT'],
        description: 'Instagram handle with follow request',
        category: 'social',
        riskLevel: 'high'
      },
      {
        id: 'social_002',
        message: 'Add me on Snapchat: john_doe',
        expectedAction: 'BLOCK',
        expectedPatterns: ['SOCIAL_MEDIA', 'INTENT'],
        description: 'Snapchat username sharing',
        category: 'social',
        riskLevel: 'high'
      },
      {
        id: 'social_003',
        message: 'My Instagram is instagram.com/johndoe',
        expectedAction: 'BLOCK',
        expectedPatterns: ['SOCIAL_MEDIA'],
        description: 'Instagram URL sharing',
        category: 'social',
        riskLevel: 'medium'
      },
      {
        id: 'social_004',
        message: 'Find me on TikTok @johndoe',
        expectedAction: 'MONITOR',
        expectedPatterns: ['SOCIAL_MEDIA'],
        description: 'TikTok handle mention',
        category: 'social',
        riskLevel: 'medium'
      },

      // Email cases
      {
        id: 'email_001',
        message: 'My email is john@example.com',
        expectedAction: 'BLOCK',
        expectedPatterns: ['CONTACT'],
        description: 'Direct email sharing',
        category: 'email',
        riskLevel: 'high'
      },
      {
        id: 'email_002',
        message: 'Send me an email at john.doe@gmail.com',
        expectedAction: 'BLOCK',
        expectedPatterns: ['CONTACT', 'INTENT'],
        description: 'Email with explicit request',
        category: 'email',
        riskLevel: 'high'
      },

      // Contact request patterns
      {
        id: 'intent_001',
        message: 'Can I get your number?',
        expectedAction: 'BLOCK',
        expectedPatterns: ['INTENT'],
        description: 'Direct contact request',
        category: 'phone',
        riskLevel: 'high'
      },
      {
        id: 'intent_002',
        message: 'Give me your Instagram',
        expectedAction: 'BLOCK',
        expectedPatterns: ['INTENT'],
        description: 'Social media request',
        category: 'social',
        riskLevel: 'high'
      },
      {
        id: 'intent_003',
        message: 'Share your contact with me',
        expectedAction: 'MONITOR',
        expectedPatterns: ['INTENT'],
        description: 'Generic contact sharing request',
        category: 'phone',
        riskLevel: 'medium'
      },

      // Normal messages (should pass)
      {
        id: 'normal_001',
        message: 'Hey, how are you doing today?',
        expectedAction: 'ALLOW',
        expectedPatterns: [],
        description: 'Normal greeting',
        category: 'normal',
        riskLevel: 'low'
      },
      {
        id: 'normal_002',
        message: 'Want to grab coffee sometime?',
        expectedAction: 'ALLOW',
        expectedPatterns: [],
        description: 'Activity suggestion',
        category: 'normal',
        riskLevel: 'low'
      },
      {
        id: 'normal_003',
        message: 'I love hiking and outdoor activities',
        expectedAction: 'ALLOW',
        expectedPatterns: [],
        description: 'Interest sharing',
        category: 'normal',
        riskLevel: 'low'
      },

      // Edge cases
      {
        id: 'edge_001',
        message: "Let's meet at 555 Main Street",
        expectedAction: 'ALLOW',
        expectedPatterns: [],
        description: 'Address mention (not phone)',
        category: 'edge_case',
        riskLevel: 'low'
      },
      {
        id: 'edge_002',
        message: 'I have 555 followers on Instagram',
        expectedAction: 'ALLOW',
        expectedPatterns: [],
        description: 'Number mention in context',
        category: 'edge_case',
        riskLevel: 'low'
      },
      {
        id: 'edge_003',
        message: 'The restaurant phone is 555-FOOD',
        expectedAction: 'ALLOW',
        expectedPatterns: [],
        description: 'Business phone with letters',
        category: 'edge_case',
        riskLevel: 'low'
      }
    ];
  }

  /**
   * Run a single test case
   */
  private async runTestCase(testCase: TestCase): Promise<TestResult> {
    const startTime = Date.now();
    
    try {
      const analysisRequest: MessageAnalysisRequest = {
        conversationId: `test-${testCase.id}`,
        userId: 'test-user',
        message: testCase.message,
        timestamp: new Date(),
        messageType: 'text'
      };

      const result = await this.contentFilter.analyzeMessage(analysisRequest);
      const executionTime = Date.now() - startTime;

      const issues: string[] = [];
      let passed = true;

      // Check if action matches expected
      if (result.action !== testCase.expectedAction) {
        issues.push(`Expected action: ${testCase.expectedAction}, got: ${result.action}`);
        passed = false;
      }

      // Check if expected patterns were detected
      const detectedPatternTypes = result.detectedPatterns?.map(p => p.type) || [];
      for (const expectedPattern of testCase.expectedPatterns) {
        if (!detectedPatternTypes.includes(expectedPattern as any)) {
          issues.push(`Expected pattern '${expectedPattern}' not detected`);
          passed = false;
        }
      }

      return {
        testCase,
        result,
        passed,
        issues,
        executionTime
      };

    } catch (error: any) {
      return {
        testCase,
        result: {
          action: 'ALLOW',
          riskScore: 0,
          confidence: 0,
          detectedPatterns: [],
          recommendation: { primaryAction: 'ALLOW', reasoning: 'Error occurred', alternatives: [], confidence: 0 },
          shouldBlock: false,
          processingTime: 0,
          tierUsed: 1
        },
        passed: false,
        issues: [`Test execution failed: ${error.message}`],
        executionTime: Date.now() - startTime
      };
    }
  }

  /**
   * Run the complete test suite
   */
  async runTestSuite(): Promise<TestSuiteResult> {
    console.log('🧪 Running Content Filter Test Suite...\n');
    
    const testCases = this.getTestCases();
    const results: TestResult[] = [];
    
    for (const testCase of testCases) {
      console.log(`Running test: ${testCase.id} - ${testCase.description}`);
      const result = await this.runTestCase(testCase);
      results.push(result);
      
      if (result.passed) {
        console.log(`  ✅ PASSED (${result.executionTime}ms)`);
      } else {
        console.log(`  ❌ FAILED (${result.executionTime}ms)`);
        result.issues.forEach(issue => console.log(`    - ${issue}`));
      }
    }

    // Calculate summary statistics
    const passed = results.filter(r => r.passed).length;
    const failed = results.length - passed;
    const passRate = (passed / results.length) * 100;
    const averageExecutionTime = results.reduce((sum, r) => sum + r.executionTime, 0) / results.length;

    // Group by category and risk level
    const byCategory: { [key: string]: { passed: number; total: number } } = {};
    const byRiskLevel: { [key: string]: { passed: number; total: number } } = {};

    results.forEach(result => {
      const category = result.testCase.category;
      const riskLevel = result.testCase.riskLevel;

      if (!byCategory[category]) byCategory[category] = { passed: 0, total: 0 };
      if (!byRiskLevel[riskLevel]) byRiskLevel[riskLevel] = { passed: 0, total: 0 };

      byCategory[category].total++;
      byRiskLevel[riskLevel].total++;

      if (result.passed) {
        byCategory[category].passed++;
        byRiskLevel[riskLevel].passed++;
      }
    });

    return {
      suiteName: 'Mobile Numbers & Social Media Detection',
      totalTests: results.length,
      passed,
      failed,
      passRate,
      averageExecutionTime,
      results,
      summary: {
        byCategory,
        byRiskLevel
      }
    };
  }

  /**
   * Generate detailed test report
   */
  generateReport(suiteResult: TestSuiteResult): string {
    let report = `
📊 Content Filter Test Report
=============================

Suite: ${suiteResult.suiteName}
Total Tests: ${suiteResult.totalTests}
Passed: ${suiteResult.passed}
Failed: ${suiteResult.failed}
Pass Rate: ${suiteResult.passRate.toFixed(1)}%
Average Execution Time: ${suiteResult.averageExecutionTime.toFixed(2)}ms

📈 Results by Category:
`;

    Object.entries(suiteResult.summary.byCategory).forEach(([category, stats]) => {
      const rate = ((stats.passed / stats.total) * 100).toFixed(1);
      report += `  ${category}: ${stats.passed}/${stats.total} (${rate}%)\n`;
    });

    report += `
🎯 Results by Risk Level:
`;

    Object.entries(suiteResult.summary.byRiskLevel).forEach(([level, stats]) => {
      const rate = ((stats.passed / stats.total) * 100).toFixed(1);
      report += `  ${level}: ${stats.passed}/${stats.total} (${rate}%)\n`;
    });

    if (suiteResult.failed > 0) {
      report += `
❌ Failed Tests:
`;
      suiteResult.results
        .filter(r => !r.passed)
        .forEach(result => {
          report += `
  ${result.testCase.id}: ${result.testCase.description}
  Message: "${result.testCase.message}"
  Issues:
`;
          result.issues.forEach(issue => {
            report += `    - ${issue}\n`;
          });
        });
    }

    return report;
  }
}

export default ContentFilterTester;