import axios from 'axios';

interface EmojiMood {
  emoji: string;
  mood: string;
}

interface WingmanRequest {
  userMessage: string;
  conversationHistory: Array<{ sender: 'user' | 'match'; message: string; timestamp: Date }>;
  userGender: string;
  targetGender: string;
}

const moods: EmojiMood[] = [
  { emoji: '😉', mood: 'playful and charming' },
  { emoji: '😏', mood: 'teasing and confident' },
  { emoji: '😎', mood: 'cool and casual' },
  { emoji: '😊', mood: 'warm and friendly' },
  { emoji: '😍', mood: 'romantic and sincere' },
  { emoji: '🤔', mood: 'curious and thoughtful' },
  { emoji: '🚀', mood: 'adventurous and energetic' },
  { emoji: '😂', mood: 'light and funny' },
];

export function parseSlashCommand(command: string): { emoji: string; text: string; isValid: boolean } {
  const match = command.trim().match(/^\/([^\s]+)(?:\s+([\s\S]*))?$/u);
  if (!match) return { emoji: '', text: '', isValid: false };
  const mood = moods.find((entry) => match[1].includes(entry.emoji));
  return { emoji: mood?.emoji || '', text: (match[2] || '').trim(), isValid: !!mood };
}

export async function generateWingmanSuggestions(request: WingmanRequest): Promise<string[]> {
  const parsed = parseSlashCommand(request.userMessage);
  if (!parsed.isValid) throw new Error('Choose a supported emoji command');
  if (!process.env.GROQ_API_KEY) throw new Error('AI suggestions are not configured');

  const mood = moods.find((entry) => entry.emoji === parsed.emoji)!;
  const context = request.conversationHistory.slice(-5)
    .map((message) => `${message.sender}: ${message.message.slice(0, 500)}`)
    .join('\n');
  const response = await axios.post(
    process.env.GROQ_API_URL || 'https://api.groq.com/openai/v1/chat/completions',
    {
      model: process.env.GROQ_WINGMAN_MODEL || 'llama-3.1-8b-instant',
      temperature: 0.7,
      max_tokens: 350,
      messages: [
        {
          role: 'system',
          content: `Write 4 concise, respectful dating chat reply options in a ${mood.mood} tone. Keep responses natural, non-explicit, and pressure-free. Return only a JSON array of strings.`,
        },
        {
          role: 'user',
          content: `Draft for: ${request.userGender} replying to ${request.targetGender}. Intent: ${parsed.text || mood.mood}. Recent conversation:\n${context || '(no prior messages)'}`,
        },
      ],
    },
    {
      timeout: 12_000,
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
    },
  );

  const raw = response.data?.choices?.[0]?.message?.content;
  if (typeof raw !== 'string') throw new Error('AI suggestion service returned no content');
  const suggestions: unknown = JSON.parse(raw);
  if (!Array.isArray(suggestions)) throw new Error('AI suggestion service returned an invalid response');
  return suggestions.filter((item): item is string => typeof item === 'string' && !!item.trim()).slice(0, 5);
}
