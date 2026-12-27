import axios from "axios";
import { log } from "console";

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

// Log API key status (without exposing the key)
console.log('🔑 GROQ API Configuration:', {
  hasApiKey: !!GROQ_API_KEY,
  keyLength: GROQ_API_KEY?.length || 0,
  keyPrefix: GROQ_API_KEY?.substring(0, 10) + '...',
  apiUrl: GROQ_API_URL
});

export async function getInterestSuggestions(selected: string) {
  const systemPrompt = `You are an AI assistant for a dating app. When given an interest, suggest 10 closely related interests as a JSON array of strings. Respond with only the JSON array, no extra text.`;
  const prompt = `Interest: ${selected}`;
  const response = await axios.post(
    GROQ_API_URL,
    {
      model: "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt }
      ]
    },
    {
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );
  const data = response.data as { choices: { message: { content: string } }[] };
  const text = data.choices[0].message.content;
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}

export async function searchInterest(prefix: string) {
  console.log('🤖 GROQ API Request for searchInterest:', {
    prefix,
    hasApiKey: !!GROQ_API_KEY,
    apiUrl: GROQ_API_URL
  });

  const systemPrompt = `You are an AI assistant for a dating app. When given a prefix, suggest 10 interests that start with that prefix as a JSON array of strings. Respond with only the JSON array, no extra text.`;
  const prompt = `Prefix: ${prefix}`;

  try {
    const response = await axios.post(
      GROQ_API_URL,
      {
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt }
        ]
      },
      {
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    console.log('✅ GROQ API Response received for searchInterest');

    const data = response.data as { choices: { message: { content: string } }[] };
    const text = data.choices[0].message.content;
    try {
      return JSON.parse(text);
    } catch {
      return [];
    }
  } catch (error: any) {
    console.error('❌ GROQ API Error in searchInterest:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      message: error.message
    });
    throw error;
  }
}


export async function generateBios(interests: string[]) {
  const systemPrompt = `You are an AI assistant for a dating app. Generate a list of 10 unique bios based on the provided interests. Respond with only the JSON array, no extra text.`;
  const prompt = `Interests: ${interests.join(", ")}`;

  const response = await axios.post(
    GROQ_API_URL,
    {
      model: "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt }
      ]
    },
    {
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );
  const data = response.data as { choices: { message: { content: string } }[] };
  let text = data.choices[0].message.content;
  console.log("Raw AI response:", text);

  // Remove code fences and trim
  text = text.replace(/```json|```/g, "").trim();

  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}


export async function correctBios(bio: string) {
  console.log('🤖 GROQ API Request for correctBios:', {
    bioLength: bio.length,
    hasApiKey: !!GROQ_API_KEY,
    apiUrl: GROQ_API_URL
  });

  const systemPrompt = `You are an AI assistant for a dating app. Given a bio, generate 5 improved and engaging versions of the bio as a JSON array of strings. Respond with only the JSON array, no extra text.`;
  const prompt = `Bio: ${bio}`;

  try {
    const response = await axios.post(
      GROQ_API_URL,
      {
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt }
        ]
      },
      {
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    console.log('✅ GROQ API Response received for correctBios');

    const data = response.data as { choices: { message: { content: string } }[] };
    let text = data.choices[0].message.content;
    console.log("Raw AI response:", text);

    // Remove code fences and trim
    text = text.replace(/```json|```/g, "").trim();

    try {
      const bios = JSON.parse(text);
      if (Array.isArray(bios) && bios.length > 0) {
        return bios;
      } else {
        throw new Error("Invalid response format");
      }
    } catch (parseError) {
      console.error("Error parsing AI response:", parseError);
      throw new Error("Failed to parse AI response");
    }
  } catch (error: any) {
    console.error('❌ GROQ API Error in correctBios:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      message: error.message
    });
    throw error;
  }
}
