import { Request, Response } from "express";
import {
  getInterestSuggestions,
  searchInterest,
  generateBios,
  correctBios
} from "../services/shared/interestService";

export const suggestInterests = async (req: Request, res: Response) => {
  const { selected } = req.query;
  if (!selected || typeof selected !== "string") {
    return res
      .status(400)
      .json({ error: "Missing or invalid 'selected' parameter" });
  }
  try {
    const suggestions = await getInterestSuggestions(selected);
    res.status(200).json({ suggestions });
  } catch (error: any) {
    res
      .status(500)
      .json({ error: error.message || "Failed to get suggestions" });
  }
};

export const searchInterests = async (req: Request, res: Response) => {
  console.log('🔍 INTERESTS SEARCH REQUEST:', {
    endpoint: '/api/interests/search',
    method: req.method,
    query: req.query,
    headers: {
      authorization: req.headers.authorization ? 'Bearer [REDACTED]' : 'None',
      contentType: req.headers['content-type'],
      userAgent: req.headers['user-agent']
    },
    timestamp: new Date().toISOString()
  });

  const { prefix } = req.query;
  if (!prefix || typeof prefix !== "string") {
    console.log('❌ INTERESTS SEARCH - Invalid prefix:', { prefix, type: typeof prefix });
    return res
      .status(400)
      .json({ error: "Missing or invalid 'prefix' parameter" });
  }

  try {
    console.log('🔍 SEARCHING INTERESTS with prefix:', prefix);
    const suggestions = await searchInterest(prefix);
    
    console.log('✅ INTERESTS SEARCH SUCCESS:', {
      prefix,
      resultCount: suggestions?.length || 0,
      results: suggestions?.slice(0, 3), // Log first 3 results
      timestamp: new Date().toISOString()
    });

    res.status(200).json({ suggestions });
  } catch (error: any) {
    console.error('❌ INTERESTS SEARCH ERROR:', {
      prefix,
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    });

    res
      .status(500)
      .json({ error: error.message || "Failed to search interests" });
  }
};

// create a new function to handle to generate a list of bio give me a list of 10 bios
export const generateBio = async (req: Request, res: Response) => {
  const { interests } = req.body;
  if (!interests || !Array.isArray(interests)) {
    return res
      .status(400)
      .json({ error: "Missing or invalid 'interests' parameter" });
  }
  try {
    const bios = await generateBios(interests);
    res.status(200).json({ bios });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to generate bios" });
  }
};

export const correctBio = async (req: Request, res: Response) => {
  console.log('📝 BIO CORRECTION REQUEST:', {
    endpoint: '/api/interests/correct-bio',
    method: req.method,
    headers: {
      authorization: req.headers.authorization ? 'Bearer [REDACTED]' : 'None',
      contentType: req.headers['content-type'],
      userAgent: req.headers['user-agent']
    },
    bodyKeys: Object.keys(req.body || {}),
    bioLength: req.body?.bio?.length || 0,
    timestamp: new Date().toISOString()
  });

  const { bio } = req.body;
  if (!bio || typeof bio !== "string") {
    console.log('❌ BIO CORRECTION - Invalid bio:', { 
      bio: bio ? '[REDACTED]' : 'undefined', 
      type: typeof bio,
      length: bio?.length || 0
    });
    return res
      .status(400)
      .json({ error: "Missing or invalid 'bio' parameter" });
  }

  try {
    console.log('📝 CORRECTING BIO:', {
      originalLength: bio.length,
      preview: bio.substring(0, 50) + (bio.length > 50 ? '...' : ''),
      timestamp: new Date().toISOString()
    });

    const correctedBio = await correctBios(bio);
    
    if (!correctedBio) {
      console.error('❌ BIO CORRECTION - Service returned null/undefined');
      return res.status(500).json({ error: "Failed to correct bio" });
    }

    console.log('✅ BIO CORRECTION SUCCESS:', {
      originalLength: bio.length,
      correctedBioCount: correctedBio.length,
      originalPreview: bio.substring(0, 30) + '...',
      correctedPreview: Array.isArray(correctedBio) ? correctedBio[0]?.substring(0, 30) + '...' : 'N/A',
      allBios: correctedBio,
      timestamp: new Date().toISOString()
    });

    res.status(200).json({ correctedBio });
  } catch (error: any) {
    console.error('❌ BIO CORRECTION ERROR:', {
      bioLength: bio.length,
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    });

    res.status(500).json({ error: error.message || "Failed to correct bio" });
  }
};
