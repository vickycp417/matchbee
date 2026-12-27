import { 
  IQuizGeneratorService, 
  DailyQuiz, 
  UserContext, 
  AIQuizPrompt, 
  GroqQuizResponse,
  QuizTemplate 
} from './interfaces';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export class QuizGeneratorService implements IQuizGeneratorService {
  
  /**
   * Generate AI-powered quiz using Groq
   */
  async generateAIQuiz(userId: string, userContext: UserContext): Promise<DailyQuiz> {
    try {
      if (!GROQ_API_KEY) {
        console.warn('GROQ_API_KEY not configured, falling back to template quiz');
        return this.generateTemplateQuiz(userId, userContext);
      }
      
      const aiPrompt = await this.buildAIPrompt(userContext, userContext.preferredModes[0] || 'swipesizzle');
      const groqResponse = await this.callGroqAPI(aiPrompt);
      
      const quiz: DailyQuiz = {
        id: uuidv4(),
        userId,
        date: new Date(),
        question: groqResponse.question,
        options: groqResponse.options.map((option, index) => ({
          id: `option_${index + 1}`,
          text: option.text,
          isCorrect: option.isCorrect
        })),
        mode: aiPrompt.mode,
        personalizedFor: userContext,
        status: 'pending',
        pointsAwarded: 0,
        expiresAt: this.getEndOfDay(),
        createdAt: new Date(),
        generatedBy: 'groq'
      };
      
      if (!this.validateQuizContent(quiz)) {
        console.warn('AI generated invalid quiz, falling back to template');
        return this.generateTemplateQuiz(userId, userContext);
      }
      
      return quiz;
    } catch (error) {
      console.error('Error generating AI quiz:', error);
      // Fallback to template quiz
      return this.generateTemplateQuiz(userId, userContext);
    }
  }
  
  /**
   * Generate quiz from predefined templates
   */
  async generateTemplateQuiz(userId: string, userContext: UserContext): Promise<DailyQuiz> {
    try {
      const templates = await this.getQuizTemplates(userContext);
      
      if (templates.length === 0) {
        // Create a default quiz if no templates available
        return this.createDefaultQuiz(userId, userContext);
      }
      
      // Select random template based on user preferences
      const selectedTemplate = this.selectTemplateForUser(templates, userContext);
      
      const quiz: DailyQuiz = {
        id: uuidv4(),
        userId,
        date: new Date(),
        question: selectedTemplate.question,
        options: selectedTemplate.options.map(option => ({
          id: option.id,
          text: option.text,
          isCorrect: option.isCorrect
        })),
        mode: selectedTemplate.mode,
        personalizedFor: userContext,
        status: 'pending',
        pointsAwarded: 0,
        expiresAt: this.getEndOfDay(),
        createdAt: new Date(),
        generatedBy: 'template'
      };
      
      return quiz;
    } catch (error) {
      console.error('Error generating template quiz:', error);
      return this.createDefaultQuiz(userId, userContext);
    }
  }
  
  /**
   * Build AI prompt for quiz generation
   */
  async buildAIPrompt(userContext: UserContext, mode: string): Promise<AIQuizPrompt> {
    // Get previous questions to avoid repetition (simplified for now)
    const previousQuestions: string[] = [];
    
    return {
      mode,
      userContext,
      previousQuestions,
      difficulty: this.inferDifficulty(userContext),
      category: this.selectCategory(userContext, mode)
    };
  }
  
  /**
   * Validate quiz content
   */
  validateQuizContent(quiz: Partial<DailyQuiz>): boolean {
    try {
      // Check required fields
      if (!quiz.question || !quiz.options || quiz.options.length < 2) {
        return false;
      }
      
      // Check question length
      if (quiz.question.length < 10 || quiz.question.length > 500) {
        return false;
      }
      
      // Check options
      if (quiz.options.length !== 2) {
        return false; // We want exactly 2 options for simplicity
      }
      
      // Check that exactly one option is correct
      const correctOptions = quiz.options.filter(option => option.isCorrect);
      if (correctOptions.length !== 1) {
        return false;
      }
      
      // Check option text length
      for (const option of quiz.options) {
        if (!option.text || option.text.length < 1 || option.text.length > 200) {
          return false;
        }
      }
      
      return true;
    } catch (error) {
      console.error('Error validating quiz content:', error);
      return false;
    }
  }
  
  /**
   * Call Groq API to generate quiz
   */
  private async callGroqAPI(aiPrompt: AIQuizPrompt): Promise<GroqQuizResponse> {
    const systemPrompt = this.buildSystemPrompt(aiPrompt);
    const userPrompt = this.buildUserPrompt(aiPrompt);
    
    const response = await axios.post(
      GROQ_API_URL,
      {
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: userPrompt
          }
        ],
        temperature: 0.7,
        max_tokens: 500
      },
      {
        headers: {
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );
    
    const content = (response.data as any).choices[0].message.content;
    return this.parseGroqResponse(content);
  }
  
  /**
   * Build system prompt for Groq
   */
  private buildSystemPrompt(aiPrompt: AIQuizPrompt): string {
    return `You are an AI assistant for a dating app gamification system. Generate a personalized daily quiz question with exactly 2 multiple choice options.

Rules:
1. Create exactly ONE question with exactly TWO options
2. One option must be correct, one must be incorrect
3. Questions should be relevant to dating, relationships, or the specific app mode
4. Keep questions engaging, fun, and appropriate
5. Avoid controversial or sensitive topics
6. Response must be valid JSON format

Response format:
{
  "question": "Your question here?",
  "options": [
    {"text": "Option 1", "isCorrect": true},
    {"text": "Option 2", "isCorrect": false}
  ],
  "explanation": "Brief explanation of the correct answer",
  "difficulty": "${aiPrompt.difficulty}",
  "category": "${aiPrompt.category}"
}`;
  }
  
  /**
   * Build user prompt for Groq
   */
  private buildUserPrompt(aiPrompt: AIQuizPrompt): string {
    const { userContext, mode, category, difficulty } = aiPrompt;
    
    let prompt = `Generate a ${difficulty} difficulty quiz question for the ${mode} dating mode.`;
    
    if (category) {
      prompt += ` Focus on the ${category} category.`;
    }
    
    if (userContext.gender) {
      prompt += ` User is ${userContext.gender}.`;
    }
    
    if (userContext.ageRange) {
      prompt += ` Age range: ${userContext.ageRange}.`;
    }
    
    if (userContext.interests && userContext.interests.length > 0) {
      prompt += ` Interests: ${userContext.interests.slice(0, 3).join(', ')}.`;
    }
    
    if (userContext.lookingFor && userContext.lookingFor.length > 0) {
      prompt += ` Looking for: ${userContext.lookingFor.join(', ')}.`;
    }
    
    prompt += ' Make it personalized and engaging!';
    
    return prompt;
  }
  
  /**
   * Parse Groq API response
   */
  private parseGroqResponse(content: string): GroqQuizResponse {
    try {
      // Clean up the response to extract JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }
      
      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate the response structure
      if (!parsed.question || !parsed.options || !Array.isArray(parsed.options)) {
        throw new Error('Invalid response structure');
      }
      
      return {
        question: parsed.question,
        options: parsed.options,
        explanation: parsed.explanation,
        difficulty: parsed.difficulty || 'medium',
        category: parsed.category || 'general'
      };
    } catch (error) {
      console.error('Error parsing Groq response:', error);
      throw new Error('Failed to parse AI response');
    }
  }
  
  /**
   * Get quiz templates (simplified - in real implementation, this would query a database)
   */
  private async getQuizTemplates(userContext: UserContext): Promise<QuizTemplate[]> {
    // For now, return hardcoded templates. In a real implementation,
    // this would query a QuizTemplate model from the database
    const templates: QuizTemplate[] = [
      {
        id: 'template_1',
        mode: 'swipesizzle',
        category: 'dating_tips',
        question: 'What\'s the best time to send a first message after matching?',
        options: [
          { id: 'opt1', text: 'Within 24 hours', isCorrect: true },
          { id: 'opt2', text: 'Wait a week to seem mysterious', isCorrect: false }
        ],
        difficulty: 'easy',
        tags: ['messaging', 'timing'],
        isActive: true
      },
      {
        id: 'template_2',
        mode: 'ninja',
        category: 'anonymous_dating',
        question: 'What makes a good anonymous profile interesting?',
        options: [
          { id: 'opt1', text: 'Mysterious but engaging bio', isCorrect: true },
          { id: 'opt2', text: 'Completely blank profile', isCorrect: false }
        ],
        difficulty: 'medium',
        tags: ['profile', 'mystery'],
        isActive: true
      },
      {
        id: 'template_3',
        mode: 'universal',
        category: 'relationship_advice',
        question: 'What\'s most important in building a connection?',
        options: [
          { id: 'opt1', text: 'Genuine conversation and shared interests', isCorrect: true },
          { id: 'opt2', text: 'Only physical attraction matters', isCorrect: false }
        ],
        difficulty: 'easy',
        tags: ['connection', 'advice'],
        isActive: true
      }
    ];
    
    // Filter templates based on user context
    return templates.filter(template => 
      template.isActive && 
      (template.mode === 'universal' || userContext.preferredModes.includes(template.mode))
    );
  }
  
  /**
   * Select template based on user preferences
   */
  private selectTemplateForUser(templates: QuizTemplate[], userContext: UserContext): QuizTemplate {
    // Prefer templates that match user's preferred modes
    const preferredTemplates = templates.filter(template =>
      userContext.preferredModes.includes(template.mode) || template.mode === 'universal'
    );
    
    const selectedTemplates = preferredTemplates.length > 0 ? preferredTemplates : templates;
    
    // Random selection
    const randomIndex = Math.floor(Math.random() * selectedTemplates.length);
    return selectedTemplates[randomIndex];
  }
  
  /**
   * Create default quiz when no templates are available
   */
  private createDefaultQuiz(userId: string, userContext: UserContext): DailyQuiz {
    return {
      id: uuidv4(),
      userId,
      date: new Date(),
      question: 'What makes a great dating profile?',
      options: [
        { id: 'opt1', text: 'Authentic photos and genuine bio', isCorrect: true },
        { id: 'opt2', text: 'Only the most flattering angles', isCorrect: false }
      ],
      mode: userContext.preferredModes[0] || 'swipesizzle',
      personalizedFor: userContext,
      status: 'pending',
      pointsAwarded: 0,
      expiresAt: this.getEndOfDay(),
      createdAt: new Date(),
      generatedBy: 'template'
    };
  }
  
  /**
   * Infer difficulty based on user context
   */
  private inferDifficulty(userContext: UserContext): 'easy' | 'medium' | 'hard' {
    // Simple logic - can be enhanced based on user's quiz history
    if (userContext.recentActivity && userContext.recentActivity.length > 10) {
      return 'hard';
    } else if (userContext.recentActivity && userContext.recentActivity.length > 5) {
      return 'medium';
    }
    return 'easy';
  }
  
  /**
   * Select category based on user context and mode
   */
  private selectCategory(userContext: UserContext, mode: string): string {
    const categories: { [key: string]: string[] } = {
      'swipesizzle': ['dating_tips', 'profile_optimization', 'conversation_starters'],
      'ninja': ['anonymous_dating', 'mystery_building', 'reveal_strategies'],
      'backdoor': ['exclusive_dating', 'premium_features', 'verification'],
      'room': ['group_dynamics', 'social_interaction', 'community_building'],
      'universal': ['relationship_advice', 'dating_psychology', 'communication']
    };
    
    const modeCategories = categories[mode] || categories['universal'];
    const randomIndex = Math.floor(Math.random() * modeCategories.length);
    return modeCategories[randomIndex];
  }
  
  /**
   * Get end of current day
   */
  private getEndOfDay(): Date {
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    return endOfDay;
  }
}