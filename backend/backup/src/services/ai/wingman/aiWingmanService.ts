import axios from 'axios';

interface EmojiMood {
  emoji: string;
  mood: string;
  tone: string;
}

interface WingmanRequest {
  userMessage: string;
  conversationHistory: Array<{
    sender: 'user' | 'match';
    message: string;
    timestamp: Date;
  }>;
  userGender: string;
  targetGender: string;
}

const EMOJI_MOOD_MAP: EmojiMood[] = [
  { emoji: '😉', mood: 'Flirty', tone: 'playful and charming' },
  { emoji: '😏', mood: 'Playful', tone: 'teasing and confident' },
  { emoji: '😎', mood: 'Confident', tone: 'cool and casual' },
  { emoji: '😈', mood: 'Naughty', tone: 'bold and suggestive' },
  { emoji: '😁', mood: 'Friendly', tone: 'warm and approachable' },
  { emoji: '😌', mood: 'Smooth', tone: 'suave and relaxed' },
  { emoji: '💫', mood: 'Romantic', tone: 'sweet and dreamy' },
  { emoji: '🙃', mood: 'Sarcastic', tone: 'witty and clever' },
  { emoji: '🚀', mood: 'Adventurous', tone: 'exciting and bold' },
  { emoji: '💘', mood: 'Cheesy', tone: 'cute and over-the-top' },
  { emoji: '🤔', mood: 'Curious', tone: 'thoughtful and intriguing' },
  { emoji: '🤫', mood: 'Mysterious', tone: 'secretive and alluring' },
  { emoji: '🫶', mood: 'Cute', tone: 'adorable and sweet' },
  { emoji: '😊', mood: 'Complimentary', tone: 'genuine and appreciative' }
];

export async function generateWingmanSuggestions(request: WingmanRequest): Promise<string[]> {
  try {
    // Parse the slash command
    const slashMatch = request.userMessage.match(/^\/(.+?)(?:\s+(.*))?$/);
    if (!slashMatch) {
      throw new Error('Invalid slash command format');
    }

    const emojiPart = slashMatch[1];
    const textPart = slashMatch[2] || '';

    // Find emoji mood
    const emojiMood = EMOJI_MOOD_MAP.find(em => emojiPart.includes(em.emoji));
    if (!emojiMood) {
      throw new Error('Emoji not recognized');
    }

    // Validate and clean text part
    const cleanTextPart = textPart.trim();
    const messageContent = cleanTextPart || 'Just the emoji';

    // Build conversation context
    const conversationContext = request.conversationHistory
      .slice(-5) // Last 5 messages for context
      .map(msg => `${msg.sender}: ${msg.message}`)
      .join('\n');

    // Create AI prompt - avoid quotes that cause JSON escaping issues
    const systemPrompt = `You are a smooth, witty wingman helping a ${request.userGender} flirt with a ${request.targetGender}. 

Your job is to take their awkward message and turn it into 4-5 smooth, clever alternatives that match the emoji mood.

EMOJI MOOD: ${emojiMood.mood} (${emojiMood.tone})
USER'S INTENDED MESSAGE: ${messageContent}

RULES:
1. Generate 4-5 different message options
2. Match the ${emojiMood.mood} tone perfectly
3. Keep messages short, punchy, and mobile-friendly
4. Make them sound natural, not robotic
5. Add appropriate emojis to enhance the vibe
6. Do not repeat the user exact words
7. Make the user sound confident and charming
8. Tailor for ${request.userGender} talking to ${request.targetGender}

CONVERSATION CONTEXT (if any):
${conversationContext}

Return ONLY a JSON array of 4-5 message suggestions, nothing else.`;

    const userPrompt = `Transform this message: /${emojiPart} ${cleanTextPart} into ${emojiMood.mood} suggestions.`;

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error('GROQ_API_KEY not configured');
    }

    const apiResponse = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'llama-3.1-8b-instant',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.9,
        max_tokens: 500,
        top_p: 0.9
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const aiResponse = (apiResponse.data as any)?.choices?.[0]?.message?.content;
    console.log('Raw AI Response:', aiResponse);
    if (!aiResponse) {
      throw new Error('No response from AI');
    }

    // Parse JSON response
    let suggestions: string[];
    try {
      suggestions = JSON.parse(aiResponse);
      console.log('Parsed AI suggestions:', suggestions);
    } catch {
      // Fallback: extract suggestions from text
      console.log('JSON parse failed, using text extraction');
      suggestions = aiResponse
        .split('\n')
        .filter((line: string) => line.trim().startsWith('"') || line.trim().startsWith('-') || line.trim().match(/^\d+\./))
        .map((line: string) => line.replace(/^[-"]\s*/, '').replace(/"$/, '').replace(/^\d+\.\s*/, '').trim())
        .filter((line: string) => line.length > 0)
        .slice(0, 5);
      console.log('Extracted suggestions:', suggestions);
    }

    // Ensure all suggestions are strings
    suggestions = suggestions.map(s => typeof s === 'string' ? s : String(s)).filter(s => s.length > 0);

    // Fallback suggestions if AI fails
    if (!suggestions || suggestions.length === 0) {
      suggestions = getFallbackSuggestions(emojiMood, textPart);
    }

    return suggestions.slice(0, 5); // Ensure max 5 suggestions

  } catch (error: any) {
    console.error('AI Wingman error:', error);
    
    // Log specific API error details
    if (error?.response) {
      console.error('API Error Response:', {
        status: error.response.status,
        statusText: error.response.statusText,
        data: error.response.data
      });
    }
    
    // Fallback to predefined suggestions
    const emojiMood = EMOJI_MOOD_MAP.find(em => request.userMessage.includes(em.emoji));
    const textPart = request.userMessage.replace(/^\/[^\s]+\s*/, '');
    
    return getFallbackSuggestions(emojiMood || EMOJI_MOOD_MAP[0], textPart);
  }
}

function getFallbackSuggestions(emojiMood: EmojiMood, textPart: string): string[] {
  const fallbackMap: Record<string, string[]> = {
    'Flirty': [
      `If ${textPart.toLowerCase()} was a crime, you'd be serving life 😉`,
      `You're dangerously ${textPart.toLowerCase()}... I might need a warning label 😏`,
      `Careful with that charm — it's a weapon of mass distraction 😌`,
      `I was going to play it cool, but then you happened 😅`,
      `That smile should come with a "Caution: Heartbreaker" sign 💘`
    ],
    'Playful': [
      `Someone's feeling confident today 😏`,
      `Oh really? Prove it 😎`,
      `I see what you're doing here... and I like it 😉`,
      `You're trouble, aren't you? 🤨`,
      `Keep talking like that and see what happens 😈`
    ],
    'Naughty': [
      `Now you've got my attention 😈`,
      `Careful... I might just take you up on that 🔥`,
      `You're playing with fire here 😏`,
      `I like where this is going... 👀`,
      `Someone's feeling bold tonight 😉`
    ],
    'Curious': [
      `Now I'm intrigued... tell me more 🤔`,
      `You've got my attention 👀`,
      `Interesting... what else? 😏`,
      `I'm listening... 🎧`,
      `You're full of surprises, aren't you? 😊`
    ]
  };

  return fallbackMap[emojiMood.mood] || fallbackMap['Flirty'];
}

export function parseSlashCommand(message: string): { emoji: string; text: string; isValid: boolean } {
  const slashMatch = message.match(/^\/(.+?)(?:\s+(.*))?$/);
  
  if (!slashMatch) {
    return { emoji: '', text: '', isValid: false };
  }

  const emojiPart = slashMatch[1];
  const textPart = slashMatch[2] || '';

  // Check if emoji is supported
  const isValidEmoji = EMOJI_MOOD_MAP.some(em => emojiPart.includes(em.emoji));

  return {
    emoji: emojiPart,
    text: textPart,
    isValid: isValidEmoji
  };
}

export function getSupportedEmojis(): EmojiMood[] {
  return EMOJI_MOOD_MAP;
}