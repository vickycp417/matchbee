import { ConversationContext, AIResponseConfig } from '../interfaces/shadowDelivery';

/**
 * AIResponseGenerator creates contextual fake responses to maintain deception
 * Generates believable recipient responses to make blocking less obvious
 * Requirements: 11.4, 9.9
 */
export class AIResponseGenerator {
  private readonly RESPONSE_TEMPLATES = {
    casual: {
      busy: [
        "Sorry, been super busy lately",
        "Hey! Just saw this, been crazy busy",
        "Sorry for the late reply, work's been insane",
        "Been swamped, sorry!",
        "Just got a chance to check messages"
      ],
      technical: [
        "My phone's been acting weird lately",
        "Sorry, my notifications aren't working properly",
        "Phone keeps glitching, did you send something?",
        "App's been buggy for me",
        "Messages aren't coming through properly"
      ],
      disinterest: [
        "Cool",
        "Ah okay",
        "I see",
        "Gotcha",
        "Mm hmm"
      ],
      deflection: [
        "Let's just chat here for now",
        "I prefer keeping things on the app",
        "This app works fine for me",
        "I'm not really into giving out my info yet",
        "Maybe we can get to know each other better first"
      ]
    },
    formal: {
      busy: [
        "I apologize for the delayed response, I've been quite busy",
        "Sorry for not getting back to you sooner, work has been demanding",
        "I've been occupied with other commitments lately",
        "My schedule has been quite hectic recently"
      ],
      technical: [
        "I'm experiencing some technical difficulties with my device",
        "There seem to be some connectivity issues on my end",
        "I'm having trouble with message notifications",
        "My phone appears to be having some software issues"
      ],
      disinterest: [
        "I understand",
        "That's interesting",
        "I see what you mean",
        "Thank you for sharing"
      ],
      deflection: [
        "I prefer to continue our conversation through this platform",
        "I'm comfortable communicating here for now",
        "Let's take things slowly and get to know each other better first",
        "I'd rather keep our communication within the app for now"
      ]
    }
  };

  private readonly TIMING_PATTERNS = {
    immediate: { min: 1000, max: 5000 },      // 1-5 seconds
    quick: { min: 30000, max: 120000 },       // 30 seconds - 2 minutes
    delayed: { min: 300000, max: 1800000 },   // 5-30 minutes
    late: { min: 3600000, max: 14400000 }     // 1-4 hours
  };

  /**
   * Generates contextual AI response based on conversation context
   * Creates believable responses that maintain deception
   */
  async generateAIResponse(context: ConversationContext): Promise<string> {
    const config = this.analyzeContextForResponse(context);
    const responseCategory = this.selectResponseCategory(context, config);
    const template = this.selectResponseTemplate(config.responseStyle, responseCategory);
    
    return this.personalizeResponse(template, context, config);
  }

  /**
   * Generates response with specific timing to match human behavior
   */
  async generateTimedResponse(
    context: ConversationContext, 
    timingType: 'immediate' | 'quick' | 'delayed' | 'late' = 'quick'
  ): Promise<{ response: string; delay: number }> {
    const response = await this.generateAIResponse(context);
    const timing = this.TIMING_PATTERNS[timingType];
    const delay = this.randomBetween(timing.min, timing.max);
    
    return { response, delay };
  }

  /**
   * Creates excuse-based responses for technical failures
   */
  async generateTechnicalExcuse(context: ConversationContext): Promise<string> {
    const config: AIResponseConfig = {
      responseStyle: Math.random() > 0.5 ? 'casual' : 'formal',
      emotionalTone: 'apologetic',
      responseLength: 'medium',
      includeExcuses: true,
      delayVariation: 0.3
    };

    const mappedStyle: 'casual' | 'formal' = 
      config.responseStyle === 'formal' ? 'formal' : 'casual';
    const templates = this.RESPONSE_TEMPLATES[mappedStyle].technical;
    const baseResponse = templates[Math.floor(Math.random() * templates.length)];
    
    // Add follow-up questions to seem more natural
    const followUps = [
      " Did you try sending something?",
      " Are your messages going through okay?",
      " Let me know if you sent anything important",
      " Hope I'm not missing your messages",
      ""
    ];
    
    const followUp = followUps[Math.floor(Math.random() * followUps.length)];
    return baseResponse + followUp;
  }

  /**
   * Generates disinterested responses to discourage further contact attempts
   */
  async generateDisinterestedResponse(context: ConversationContext): Promise<string> {
    const config: AIResponseConfig = {
      responseStyle: 'casual',
      emotionalTone: 'distant',
      responseLength: 'short',
      includeExcuses: false,
      delayVariation: 0.5
    };

    const mappedStyle: 'casual' | 'formal' = 
      config.responseStyle === 'formal' ? 'formal' : 'casual';
    const templates = this.RESPONSE_TEMPLATES[mappedStyle].disinterest;
    const response = templates[Math.floor(Math.random() * templates.length)];
    
    // Sometimes add a topic change to redirect conversation
    if (Math.random() < 0.3) {
      const topicChanges = [
        " So how was your day?",
        " What have you been up to?",
        " How's your week going?",
        " Anything interesting happening?"
      ];
      const topicChange = topicChanges[Math.floor(Math.random() * topicChanges.length)];
      return response + topicChange;
    }
    
    return response;
  }

  /**
   * Creates deflection responses when contact sharing is attempted
   */
  async generateDeflectionResponse(context: ConversationContext): Promise<string> {
    const config: AIResponseConfig = {
      responseStyle: Math.random() > 0.7 ? 'formal' : 'casual',
      emotionalTone: 'friendly',
      responseLength: 'medium',
      includeExcuses: false,
      delayVariation: 0.2
    };

    const mappedStyle: 'casual' | 'formal' = 
      config.responseStyle === 'formal' ? 'formal' : 'casual';
    const templates = this.RESPONSE_TEMPLATES[mappedStyle].deflection;
    const baseResponse = templates[Math.floor(Math.random() * templates.length)];
    
    // Add positive reinforcement to maintain engagement
    const reinforcements = [
      " I'm enjoying our conversation here!",
      " This app is pretty convenient actually",
      " I like getting to know people gradually",
      " No rush, right?",
      ""
    ];
    
    const reinforcement = reinforcements[Math.floor(Math.random() * reinforcements.length)];
    return baseResponse + reinforcement;
  }

  /**
   * Analyzes conversation context to determine appropriate response configuration
   */
  private analyzeContextForResponse(context: ConversationContext): AIResponseConfig {
    const messageCount = context.messageHistory.length;
    const conversationAge = Date.now() - context.lastActivity.getTime();
    const recentMessages = context.messageHistory.slice(-5);
    
    // Determine response style based on conversation formality
    const formalityScore = this.calculateFormalityScore(recentMessages);
    const responseStyle = formalityScore > 0.6 ? 'formal' : 'casual';
    
    // Determine emotional tone based on conversation sentiment
    let emotionalTone: 'neutral' | 'friendly' | 'distant' | 'apologetic' = 'neutral';
    if (context.sentimentScore > 0.3) emotionalTone = 'friendly';
    else if (context.sentimentScore < -0.2) emotionalTone = 'distant';
    else if (conversationAge > 3600000) emotionalTone = 'apologetic'; // > 1 hour
    
    // Determine response length based on conversation pattern
    const avgMessageLength = recentMessages.reduce((sum, msg) => sum + msg.content.length, 0) / recentMessages.length;
    let responseLength: 'short' | 'medium' | 'long' = 'medium';
    if (avgMessageLength < 30) responseLength = 'short';
    else if (avgMessageLength > 100) responseLength = 'long';
    
    return {
      responseStyle,
      emotionalTone,
      responseLength,
      includeExcuses: conversationAge > 1800000, // > 30 minutes
      delayVariation: Math.random() * 0.5 + 0.1 // 0.1 to 0.6
    };
  }

  /**
   * Selects appropriate response category based on context and recent messages
   */
  private selectResponseCategory(context: ConversationContext, config: AIResponseConfig): string {
    const recentMessages = context.messageHistory.slice(-3);
    const lastMessage = recentMessages[recentMessages.length - 1];
    
    // Check if last message contained contact-related content
    const contactKeywords = ['number', 'phone', 'call', 'text', 'email', 'instagram', 'snap', 'whatsapp', 'contact'];
    const hasContactRequest = contactKeywords.some(keyword => 
      lastMessage?.content.toLowerCase().includes(keyword)
    );
    
    if (hasContactRequest) {
      return Math.random() > 0.5 ? 'deflection' : 'technical';
    }
    
    // Check conversation age for busy responses
    const conversationAge = Date.now() - context.lastActivity.getTime();
    if (conversationAge > 1800000) { // > 30 minutes
      return 'busy';
    }
    
    // Default to slight disinterest to discourage escalation
    return Math.random() > 0.7 ? 'disinterest' : 'busy';
  }

  /**
   * Selects specific response template from category
   */
  private selectResponseTemplate(style: 'casual' | 'formal' | 'brief' | 'detailed', category: string): string {
    // Map all style types to supported template styles
    const mappedStyle: 'casual' | 'formal' = 
      style === 'formal' ? 'formal' : 'casual'; // brief and detailed map to casual
    
    const styleTemplates = this.RESPONSE_TEMPLATES[mappedStyle];
    const validCategories = ['busy', 'technical', 'disinterest', 'deflection'];
    const validCategory = validCategories.includes(category) ? category : 'busy';
    const templates = (styleTemplates as any)[validCategory] || styleTemplates.busy;
    return templates[Math.floor(Math.random() * templates.length)];
  }

  /**
   * Personalizes response based on context and configuration
   */
  private personalizeResponse(template: string, context: ConversationContext, config: AIResponseConfig): string {
    let response = template;
    
    // Add variation to avoid repetitive responses
    if (config.delayVariation > 0.3) {
      const variations = ['...', '!', '.', ' haha', ' lol'];
      if (Math.random() < 0.3) {
        const variation = variations[Math.floor(Math.random() * variations.length)];
        response += variation;
      }
    }
    
    // Occasionally add typos for realism (very sparingly)
    if (Math.random() < 0.05) {
      response = this.addRealisticTypo(response);
    }
    
    return response;
  }

  /**
   * Calculates formality score based on message content
   */
  private calculateFormalityScore(messages: any[]): number {
    let formalityScore = 0;
    const totalMessages = messages.length;
    
    if (totalMessages === 0) return 0.5;
    
    messages.forEach(message => {
      const content = message.content.toLowerCase();
      
      // Formal indicators
      if (content.includes('please') || content.includes('thank you') || content.includes('appreciate')) {
        formalityScore += 0.2;
      }
      if (content.length > 50 && !content.includes('lol') && !content.includes('haha')) {
        formalityScore += 0.1;
      }
      
      // Casual indicators
      if (content.includes('lol') || content.includes('haha') || content.includes('omg')) {
        formalityScore -= 0.2;
      }
      if (content.includes('ur') || content.includes('u') || content.includes('gonna')) {
        formalityScore -= 0.1;
      }
    });
    
    return Math.max(0, Math.min(1, formalityScore / totalMessages + 0.5));
  }

  /**
   * Adds realistic typos occasionally for authenticity
   */
  private addRealisticTypo(text: string): string {
    const commonTypos: Record<string, string> = {
      'the': 'teh',
      'and': 'adn',
      'you': 'yuo',
      'are': 'rae',
      'been': 'beeen',
      'really': 'realy',
      'sorry': 'sory'
    };
    
    const words = text.split(' ');
    const wordToReplace = words.find(word => commonTypos[word.toLowerCase()]);
    
    if (wordToReplace) {
      return text.replace(wordToReplace, commonTypos[wordToReplace.toLowerCase()]);
    }
    
    return text;
  }

  /**
   * Generates random number between min and max (inclusive)
   */
  private randomBetween(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
}