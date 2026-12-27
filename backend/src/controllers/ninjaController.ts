import { Request, Response } from 'express';
import { NinjaService } from '../services/modes/ninja/ninjaService';

export class NinjaController {

  // Create ninja profile
  static async createProfile(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const profileData = req.body;

      const result = await NinjaService.createNinjaProfile(userId, profileData);

      res.status(201).json({
        success: true,
        message: 'Ninja profile created successfully',
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to create ninja profile'
      });
    }
  }

  // Get ninja profile
  static async getProfile(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const result = await NinjaService.getNinjaProfile(userId);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error.message || 'Ninja profile not found'
      });
    }
  }

  // Update ninja profile
  static async updateProfile(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const updateData = req.body;

      const result = await NinjaService.updateNinjaProfile(userId, updateData);

      res.status(200).json({
        success: true,
        message: 'Ninja profile updated successfully',
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to update ninja profile'
      });
    }
  }

  // Get anonymous profiles for swiping
  static async getAnonymousProfiles(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await NinjaService.getAnonymousProfiles(userId, page, limit);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to get anonymous profiles'
      });
    }
  }

  // Anonymous swipe
  static async anonymousSwipe(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const { targetProfileId, swipeType } = req.body;

      const result = await NinjaService.anonymousSwipe(userId, targetProfileId, swipeType);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to process swipe'
      });
    }
  }

  // Request profile reveal
  static async requestProfileReveal(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const { targetUserId } = req.body;

      const result = await NinjaService.requestProfileReveal(userId, targetUserId);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to request profile reveal'
      });
    }
  }

  // Respond to profile reveal request
  static async respondToProfileReveal(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const { revealId, decision } = req.body;

      const result = await NinjaService.respondToProfileReveal(userId, revealId, decision);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to respond to reveal request'
      });
    }
  }

  // Get profile reveal requests
  static async getProfileRevealRequests(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const type = req.query.type as 'sent' | 'received' || 'received';

      const result = await NinjaService.getProfileRevealRequests(userId, type);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to get reveal requests'
      });
    }
  }

  // Check if can see full profile
  static async canSeeFullProfile(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const { targetUserId } = req.params;

      const result = await NinjaService.canSeeFullProfile(userId, targetUserId);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to check profile visibility'
      });
    }
  }

  // Get ninja matches
  static async getNinjaMatches(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const result = await NinjaService.getNinjaMatches(userId);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to get ninja matches'
      });
    }
  }

  // ============================================================================
  // MIGRATION NOTICE: Chat methods moved to unified chat system
  // ============================================================================
  // 
  // getNinjaChats -> Moved to /api/chats/ninja/accepted (chatController.getNinjaChats)
  // getNinjaChatHistory -> Moved to /api/chats/ninja/:chatId/history (chatController.getNinjaChatHistory)
  //
  // All ninja chat functionality is now handled by the unified chat service
  // with ninja-specific anonymity and reveal logic built-in
  // ============================================================================

  // Reveal decision (for match-based reveals)
  static async revealDecision(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const { matchId, decision } = req.body;

      const result = await NinjaService.revealDecision(userId, matchId, decision);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to process reveal decision'
      });
    }
  }

  // Send first message (creates chat request)
  static async sendFirstMessage(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const { toUserId, message, firstMessage, messageType, mediaInfo } = req.body;

      // Accept both 'message' and 'firstMessage' parameter names
      const messageContent = message || firstMessage;
      
      console.log(`[sendFirstMessage] Request body:`, { toUserId, message, firstMessage, messageType, messageContent });

      // Validate required fields
      if (!toUserId) {
        return res.status(400).json({
          success: false,
          message: 'Target user ID is required'
        });
      }

      if (!messageContent || messageContent.trim() === '') {
        return res.status(400).json({
          success: false,
          message: 'Message content is required'
        });
      }

      const result = await NinjaService.sendFirstMessage(userId, toUserId, messageContent.trim(), messageType || 'text', mediaInfo);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to send first message'
      });
    }
  }

  // Respond to chat request
  static async respondToChatRequest(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const { requestId, decision } = req.body;

      const result = await NinjaService.respondToChatRequest(userId, requestId, decision);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to respond to chat request'
      });
    }
  }

  // Get chat requests
  static async getChatRequests(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
      }

      const type = req.query.type as 'sent' | 'received' || 'received';

      const result = await NinjaService.getChatRequests(userId, type);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to get chat requests'
      });
    }
  }
}