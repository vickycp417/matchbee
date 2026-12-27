import axios from 'axios';

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export class NinjaSuggestionsService {
  
  // Generate creative anonymous names for ninja mode
  static async generateAnonymousNames(userProfile?: any): Promise<string[]> {
    try {
      if (!GROQ_API_KEY) {
        throw new Error('GROQ_API_KEY not configured');
      }

      const systemPrompt = `You are a creative name generator for an anonymous dating app called "Ninja Mode". 
Generate mysterious, intriguing, and fun anonymous names that:
1. Are 15 characters or less
2. Sound mysterious but approachable
3. Are gender-neutral when possible
4. Avoid real names or identifiable information
5. Create intrigue and curiosity
6. Are memorable and unique
7. Mix playful and mysterious vibes

Categories to inspire from:
- Mystical/Fantasy: ShadowWhisperer, MoonWalker, StarGazer
- Playful/Fun: CoffeeMystery, BookwormNinja, DancingShadow  
- Intriguing: MidnightMuse, SecretSmile, WhisperWind
- Nature: OceanDrifter, ForestGhost, UrbanOwl
- Artistic: SketchySoul, MelodyMaker, WordWeaver

Return ONLY a JSON array of 8 unique name suggestions, nothing else.`;

      const userPrompt = userProfile 
        ? `Generate anonymous names considering: interests in ${userProfile.interests?.join(', ') || 'various topics'}, age range ${userProfile.age || 'young adult'}`
        : "Generate diverse and creative anonymous names for ninja dating mode";

      const response = await axios.post(
        GROQ_API_URL,
        {
          model: 'llama-3.1-8b-instant',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.9,
          max_tokens: 400,
          top_p: 0.95
        },
        {
          headers: {
            'Authorization': `Bearer ${GROQ_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const aiResponse = (response.data as any)?.choices?.[0]?.message?.content;
      if (!aiResponse) {
        throw new Error('No response from AI');
      }

      // Parse JSON response
      let suggestions: string[];
      try {
        suggestions = JSON.parse(aiResponse);
      } catch (parseError) {
        console.error('Failed to parse AI response:', aiResponse);
        // Fallback to default names if parsing fails
        suggestions = [
          "MysteryMuse", "ShadowDancer", "WhisperWind", "StarGazer", 
          "MoonWalker", "SecretSmile", "DreamWeaver", "MidnightOwl"
        ];
      }

      // Validate and filter suggestions
      const validSuggestions = suggestions
        .filter(name => typeof name === 'string' && name.length <= 15 && name.length >= 3)
        .slice(0, 8);

      return validSuggestions.length > 0 ? validSuggestions : [
        "MysteryMuse", "ShadowDancer", "WhisperWind", "StarGazer", 
        "MoonWalker", "SecretSmile", "DreamWeaver", "MidnightOwl"
      ];

    } catch (error) {
      console.error('Error generating anonymous names:', error);
      // Return fallback names
      return [
        "MysteryMuse", "ShadowDancer", "WhisperWind", "StarGazer", 
        "MoonWalker", "SecretSmile", "DreamWeaver", "MidnightOwl"
      ];
    }
  }

  // Generate short intro suggestions for ninja mode  
  static async generateIntroSuggestions(userProfile?: any): Promise<string[]> {
    try {
      if (!GROQ_API_KEY) {
        throw new Error('GROQ_API_KEY not configured');
      }

      const systemPrompt = `You are a creative copywriter for an anonymous dating app called "Ninja Mode". 
Generate short, intriguing intro texts that:
1. Are 45 characters or less (strict limit)
2. Create mystery and curiosity  
3. Are flirty but not explicit
4. Sound confident and interesting
5. Make people want to know more
6. Avoid clichés and generic phrases
7. Are engaging conversation starters
8. Work for anonymous dating context

Style examples:
- "Coffee addict seeking adventure partner ☕"
- "Books by day, mysteries by night 📚"
- "Collector of random facts & deep talks"
- "Dancing through life, one song at a time"
- "Sunset chaser with hidden talents ✨"
- "Wordsmith looking for plot twists"
- "Midnight conversations are my specialty"

Return ONLY a JSON array of 8 unique intro suggestions, nothing else.`;

      const userPrompt = userProfile?.interests 
        ? `Generate intros for someone interested in: ${userProfile.interests.slice(0, 3).join(', ')}`
        : "Generate diverse and mysterious intro suggestions for anonymous dating";

      const response = await axios.post(
        GROQ_API_URL,
        {
          model: 'llama-3.1-8b-instant',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.8,
          max_tokens: 400,
          top_p: 0.9
        },
        {
          headers: {
            'Authorization': `Bearer ${GROQ_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const aiResponse = (response.data as any)?.choices?.[0]?.message?.content;
      if (!aiResponse) {
        throw new Error('No response from AI');
      }

      // Parse JSON response
      let suggestions: string[];
      try {
        suggestions = JSON.parse(aiResponse);
      } catch (parseError) {
        console.error('Failed to parse AI response:', aiResponse);
        // Fallback to default intros if parsing fails
        suggestions = [
          "Coffee addict seeking adventure partner ☕",
          "Books by day, mysteries by night 📚", 
          "Collector of random facts & deep talks",
          "Dancing through life, one song at a time",
          "Sunset chaser with hidden talents ✨",
          "Wordsmith looking for plot twists",
          "Midnight conversations are my specialty",
          "Dreamer with feet on the ground 🌙"
        ];
      }

      // Validate and filter suggestions (45 char limit)
      const validSuggestions = suggestions
        .filter(intro => typeof intro === 'string' && intro.length <= 45 && intro.length >= 10)
        .slice(0, 8);

      return validSuggestions.length > 0 ? validSuggestions : [
        "Coffee addict seeking adventure partner ☕",
        "Books by day, mysteries by night 📚", 
        "Collector of random facts & deep talks",
        "Dancing through life, one song at a time",
        "Sunset chaser with hidden talents ✨",
        "Wordsmith looking for plot twists", 
        "Midnight conversations are my specialty",
        "Dreamer with feet on the ground 🌙"
      ];

    } catch (error) {
      console.error('Error generating intro suggestions:', error);
      // Return fallback intros
      return [
        "Coffee addict seeking adventure partner ☕",
        "Books by day, mysteries by night 📚", 
        "Collector of random facts & deep talks",
        "Dancing through life, one song at a time",
        "Sunset chaser with hidden talents ✨",
        "Wordsmith looking for plot twists", 
        "Midnight conversations are my specialty",
        "Dreamer with feet on the ground 🌙"
      ];
    }
  }
}