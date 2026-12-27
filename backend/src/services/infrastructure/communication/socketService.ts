import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import jwt from 'jsonwebtoken';
import { sendMessageService, markMessagesAsSeenService } from '../../core/chat/chatService';
import { ContentFilterService } from '../../filtering/contentFilter/ContentFilterService';
import { MessageAnalysisRequest } from '../../filtering/contentFilter/interfaces/DataInterfaces';
import { messageQueue } from '../../filtering/contentFilter/utils/MessageQueue';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  user?: any;
}

// Global variables for load monitoring
let activeConnections = 0;
let messagesPerSecond = 0;
let lastMessageCount = 0;
let lastCountTime = Date.now();

// Global io instance for use by other services
let globalIo: SocketIOServer | null = null;

// Update message rate tracking
setInterval(() => {
  const now = Date.now();
  const timeDiff = (now - lastCountTime) / 1000;
  messagesPerSecond = (messagesPerSecond - lastMessageCount) / timeDiff;
  lastMessageCount = 0;
  lastCountTime = now;
}, 1000);

export function initializeSocket(server: HTTPServer) {
  const io = new SocketIOServer(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  // Set global io instance for use by other services
  globalIo = io;

  // Authentication middleware
  io.use(async (socket: any, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as any;
      socket.userId = decoded.id;
      socket.user = decoded;
      
      next();
    } catch (error) {
      next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`User ${socket.userId} connected to chat`);
    
    // Track active connections for load management
    activeConnections++;

    // Join user to their personal room for notifications
    socket.join(`user_${socket.userId}`);
    
    // Join roam discovery room for real-time companion updates
    socket.join('roam_discovery');

    // Join a chat room
    socket.on('join_chat', (chatId: string) => {
      socket.join(`chat_${chatId}`);
      console.log(`User ${socket.userId} joined chat ${chatId}`);
      
      // Notify others in the chat that user is online
      socket.to(`chat_${chatId}`).emit('user_online', {
        userId: socket.userId,
        timestamp: new Date()
      });
    });

    // Leave a chat room
    socket.on('leave_chat', (chatId: string) => {
      socket.leave(`chat_${chatId}`);
      console.log(`User ${socket.userId} left chat ${chatId}`);
      
      // Notify others that user left
      socket.to(`chat_${chatId}`).emit('user_offline', {
        userId: socket.userId,
        timestamp: new Date()
      });
    });

    // Handle typing indicator
    socket.on('typing_start', (data: { chatId: string }) => {
      socket.to(`chat_${data.chatId}`).emit('user_typing', {
        userId: socket.userId,
        isTyping: true,
        timestamp: new Date()
      });
    });

    socket.on('typing_stop', (data: { chatId: string }) => {
      socket.to(`chat_${data.chatId}`).emit('user_typing', {
        userId: socket.userId,
        isTyping: false,
        timestamp: new Date()
      });
    });

    // Handle batch message processing for high-volume scenarios
    socket.on('send_message_batch', async (data: {
      messages: Array<{
        chatId: string;
        content: string;
        messageType?: 'text' | 'emoji' | 'image' | 'gif';
        priority?: 'low' | 'medium' | 'high' | 'urgent';
      }>;
    }) => {
      try {
        console.log(`[SocketService] Processing batch of ${data.messages.length} messages`);
        
        const batchResults: any[] = [];
        
        // Process each message through the queue
        for (const message of data.messages) {
          const analysisRequest: MessageAnalysisRequest = {
            conversationId: message.chatId,
            userId: socket.userId!,
            message: message.content,
            timestamp: new Date(),
            messageType: message.messageType || 'text'
          };

          // Queue message for processing
          const messageId = await messageQueue.enqueue(
            analysisRequest,
            message.priority || 'medium',
            (result) => {
              // Send individual result back to client
              socket.emit('batch_message_processed', {
                messageId,
                chatId: message.chatId,
                result,
                timestamp: new Date()
              });
            }
          );

          batchResults.push({ messageId, chatId: message.chatId });
        }

        // Send batch acknowledgment
        socket.emit('batch_queued', {
          batchSize: data.messages.length,
          messageIds: batchResults,
          queueStats: messageQueue.getStats(),
          timestamp: new Date()
        });

      } catch (error: any) {
        console.error('[SocketService] Batch processing failed:', error);
        socket.emit('batch_error', {
          error: error.message,
          timestamp: new Date()
        });
      }
    });

    // Handle real-time message sending with content filtering
    socket.on('send_message', async (data: { 
      chatId: string; 
      content: string; 
      messageType?: 'text' | 'emoji' | 'image' | 'gif';
      useQueue?: boolean;
    }) => {
      try {
        // Track message rate for load management
        lastMessageCount++;
        // Create analysis request for filtering
        const analysisRequest: MessageAnalysisRequest = {
          conversationId: data.chatId,
          userId: socket.userId!,
          message: data.content,
          timestamp: new Date(),
          messageType: data.messageType || 'text'
        };

        let filterResult;

        // Choose processing method based on system load and user preference
        if (data.useQueue || await shouldUseQueue()) {
          console.log(`[SocketService] Using queue for message processing`);
          
          // Use queue for high-volume scenarios
          const messageId = await messageQueue.enqueue(
            analysisRequest,
            'high', // Real-time messages get high priority
            (result) => {
              // Process result when queue completes
              handleQueuedMessageResult(socket, data.chatId, result);
            }
          );

          // Send immediate acknowledgment
          socket.emit('message_queued', {
            messageId,
            chatId: data.chatId,
            estimatedProcessingTime: messageQueue.getStats().averageProcessingTime,
            timestamp: new Date()
          });

          return; // Exit early for queued processing

        } else {
          console.log(`[SocketService] Using real-time processing`);
          
          // Real-time content filtering for immediate processing
          const contentFilter = new ContentFilterService();
          
          // Perform real-time filtering with callback for immediate feedback
          filterResult = await contentFilter.filterMessageRealTime(
            analysisRequest,
            (result) => {
              // Send real-time filter status to sender
              socket.emit('filter_status', {
                riskScore: result.riskScore,
                action: result.action,
                confidence: result.confidence,
                timestamp: new Date()
              });
            }
          );
        }

        // If message is blocked, handle appropriately
        if (filterResult.shouldBlock) {
          console.log(`[SocketService] Message blocked in real-time: ${filterResult.action}`);
          
          // For shadow delivery, show success to sender but don't broadcast
          if (filterResult.shadowResponse?.showAsDelivered) {
            socket.emit('message_sent', {
              messageId: 'temp_' + Date.now(),
              status: 'delivered', // Fake delivery status
              timestamp: new Date(),
              shadowDelivered: true
            });
            
            // Don't emit to other users - shadow delivery
            return;
          } else {
            // Immediate block - notify sender
            socket.emit('message_blocked', {
              reason: 'Content policy violation',
              action: filterResult.action,
              riskScore: filterResult.riskScore,
              timestamp: new Date()
            });
            return;
          }
        }

        // If filtering passed, proceed with normal message sending
        const result = await sendMessageService(
          data.chatId, 
          socket.userId!, 
          data.content, 
          data.messageType || 'text'
        );

        // Emit to all users in the chat room (normal delivery)
        io.to(`chat_${data.chatId}`).emit('new_message', {
          message: result.message,
          chatId: data.chatId,
          timestamp: new Date(),
          filtered: result.filtered || false,
          filterAction: result.filterAction
        });

        // Send delivery confirmation to sender
        socket.emit('message_sent', {
          messageId: 'temp_' + Date.now(),
          status: 'delivered',
          timestamp: new Date(),
          filtered: result.filtered || false
        });

      } catch (error: any) {
        console.error('[SocketService] Real-time message processing failed:', error);
        
        socket.emit('message_error', {
          error: error.message,
          timestamp: new Date()
        });
      }
    });

    // Handle message seen status
    socket.on('mark_messages_seen', async (data: { chatId: string }) => {
      try {
        await markMessagesAsSeenService(data.chatId, socket.userId!);
        
        // Notify other participants that messages were seen
        socket.to(`chat_${data.chatId}`).emit('messages_seen', {
          userId: socket.userId,
          chatId: data.chatId,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('error', {
          message: error.message,
          timestamp: new Date()
        });
      }
    });

    // Handle new match notifications
    socket.on('new_match', (data: { targetUserId: string; matchId: string }) => {
      // Notify the matched user
      io.to(`user_${data.targetUserId}`).emit('match_notification', {
        matchId: data.matchId,
        userId: socket.userId,
        message: "🎉 You have a new match!",
        timestamp: new Date()
      });
    });

    // Handle like notifications
    socket.on('new_like', (data: { targetUserId: string }) => {
      // Notify the liked user
      io.to(`user_${data.targetUserId}`).emit('like_notification', {
        userId: socket.userId,
        message: "Someone likes you! 👀",
        timestamp: new Date()
      });
    });

    // Roam-specific event handlers
    
    // Handle roam availability updates
    socket.on('update_roam_availability', async (data: { 
      available: boolean; 
      status?: string; 
      expirationMinutes?: number 
    }) => {
      try {
        // Import RoamService dynamically to avoid circular dependency
        const { RoamService } = await import('../../modes/roam/roamService');
        
        const result = await RoamService.updateAvailability(socket.userId!, data, io);
        
        // Send confirmation to the user
        socket.emit('availability_updated', {
          success: true,
          availability: result.availability,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('availability_error', {
          error: error.message,
          timestamp: new Date()
        });
      }
    });

    // Handle joining roam companion discovery
    socket.on('join_roam_discovery', () => {
      socket.join('roam_discovery');
      console.log(`User ${socket.userId} joined roam discovery`);
    });

    // Handle leaving roam companion discovery
    socket.on('leave_roam_discovery', () => {
      socket.leave('roam_discovery');
      console.log(`User ${socket.userId} left roam discovery`);
    });

    // Handle roam companion status requests
    socket.on('get_companion_status', async (data: { companionId: string }) => {
      try {
        // Import RoamProfile dynamically
        const { RoamProfile } = await import('../../../models/RoamProfile');
        
        const companionProfile = await RoamProfile.findOne({
          userId: data.companionId
        }).select('currentlyAvailable availabilityStatus availabilityExpiration');

        socket.emit('companion_status', {
          companionId: data.companionId,
          available: companionProfile?.currentlyAvailable || false,
          status: companionProfile?.availabilityStatus || '',
          expiresAt: companionProfile?.availabilityExpiration,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('companion_status_error', {
          error: error.message,
          companionId: data.companionId,
          timestamp: new Date()
        });
      }
    });

    // Handle activity planning status updates
    socket.on('activity_status_update', (data: { 
      matchId: string; 
      status: string; 
      activityId?: string 
    }) => {
      // Broadcast activity status to both participants
      socket.to(`chat_${data.matchId}`).emit('activity_status_changed', {
        matchId: data.matchId,
        status: data.status,
        activityId: data.activityId,
        updatedBy: socket.userId,
        timestamp: new Date()
      });
    });

    // Handle roam match notifications
    socket.on('roam_match_created', (data: { 
      targetUserId: string; 
      matchId: string; 
      sharedActivities: string[] 
    }) => {
      // Notify the matched user with roam-specific data
      io.to(`user_${data.targetUserId}`).emit('roam_match_notification', {
        matchId: data.matchId,
        userId: socket.userId,
        sharedActivities: data.sharedActivities,
        message: "🎉 You found an activity companion!",
        timestamp: new Date()
      });
    });

    // Enhanced roam-specific event handlers for task 10.1

    // Handle activity suggestion events
    socket.on('suggest_activity', async (data: {
      matchId: string;
      activityType: string;
      title: string;
      description: string;
      suggestedDate: Date;
      location: {
        name: string;
        address: string;
        coordinates: [number, number];
      };
    }) => {
      try {
        // Broadcast activity suggestion to the match chat
        socket.to(`chat_${data.matchId}`).emit('activity_suggested', {
          matchId: data.matchId,
          suggestedBy: socket.userId,
          activityData: data,
          timestamp: new Date()
        });

        // Send confirmation to sender
        socket.emit('activity_suggestion_sent', {
          matchId: data.matchId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('activity_suggestion_error', {
          error: error.message,
          matchId: data.matchId,
          timestamp: new Date()
        });
      }
    });

    // Handle activity response events
    socket.on('respond_to_activity', async (data: {
      matchId: string;
      activityId: string;
      response: 'accept' | 'decline' | 'counter-propose';
      counterProposal?: {
        suggestedDate?: Date;
        location?: {
          name: string;
          address: string;
          coordinates: [number, number];
        };
        notes?: string;
      };
    }) => {
      try {
        // Broadcast activity response to the match chat
        socket.to(`chat_${data.matchId}`).emit('activity_response_received', {
          matchId: data.matchId,
          activityId: data.activityId,
          respondedBy: socket.userId,
          response: data.response,
          counterProposal: data.counterProposal,
          timestamp: new Date()
        });

        // Send confirmation to responder
        socket.emit('activity_response_sent', {
          matchId: data.matchId,
          activityId: data.activityId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('activity_response_error', {
          error: error.message,
          matchId: data.matchId,
          activityId: data.activityId,
          timestamp: new Date()
        });
      }
    });

    // Handle activity confirmation events
    socket.on('confirm_activity', async (data: {
      matchId: string;
      activityId: string;
      finalDetails: {
        confirmedDate: Date;
        meetupTime: Date;
        meetupLocation: string;
        specialInstructions?: string;
      };
    }) => {
      try {
        // Broadcast activity confirmation to the match chat
        io.to(`chat_${data.matchId}`).emit('activity_confirmed', {
          matchId: data.matchId,
          activityId: data.activityId,
          confirmedBy: socket.userId,
          finalDetails: data.finalDetails,
          timestamp: new Date()
        });

        // Send confirmation to confirmer
        socket.emit('activity_confirmation_sent', {
          matchId: data.matchId,
          activityId: data.activityId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('activity_confirmation_error', {
          error: error.message,
          matchId: data.matchId,
          activityId: data.activityId,
          timestamp: new Date()
        });
      }
    });

    // Handle location sharing for meetups
    socket.on('share_location', async (data: {
      matchId: string;
      activityId?: string;
      location: {
        coordinates: [number, number];
        accuracy: number;
        timestamp: Date;
      };
      shareType: 'meetup' | 'live' | 'emergency';
      expirationMinutes?: number;
    }) => {
      try {
        // Broadcast location to the match chat
        socket.to(`chat_${data.matchId}`).emit('location_shared', {
          matchId: data.matchId,
          activityId: data.activityId,
          sharedBy: socket.userId,
          location: data.location,
          shareType: data.shareType,
          expiresAt: data.expirationMinutes ? 
            new Date(Date.now() + data.expirationMinutes * 60000) : null,
          timestamp: new Date()
        });

        // Send confirmation to sharer
        socket.emit('location_share_sent', {
          matchId: data.matchId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('location_share_error', {
          error: error.message,
          matchId: data.matchId,
          timestamp: new Date()
        });
      }
    });

    // Handle safety check-in events
    socket.on('safety_checkin', async (data: {
      matchId: string;
      activityId?: string;
      status: 'safe' | 'need_help' | 'emergency';
      location?: {
        coordinates: [number, number];
        accuracy: number;
      };
      message?: string;
    }) => {
      try {
        if (data.status === 'emergency') {
          // Emergency broadcast to all relevant parties
          socket.to(`chat_${data.matchId}`).emit('emergency_alert', {
            matchId: data.matchId,
            activityId: data.activityId,
            userId: socket.userId,
            location: data.location,
            message: data.message,
            timestamp: new Date()
          });

          // Also notify user's personal room for emergency contacts
          io.to(`user_${socket.userId}`).emit('emergency_broadcast', {
            matchId: data.matchId,
            activityId: data.activityId,
            location: data.location,
            message: data.message,
            timestamp: new Date()
          });
        } else {
          // Regular safety check-in
          socket.to(`chat_${data.matchId}`).emit('safety_checkin_received', {
            matchId: data.matchId,
            activityId: data.activityId,
            userId: socket.userId,
            status: data.status,
            location: data.location,
            message: data.message,
            timestamp: new Date()
          });
        }

        // Send confirmation to checker
        socket.emit('safety_checkin_sent', {
          matchId: data.matchId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('safety_checkin_error', {
          error: error.message,
          matchId: data.matchId,
          timestamp: new Date()
        });
      }
    });

    // Handle enhanced availability broadcasting
    socket.on('broadcast_availability_change', async (data: {
      userId: string;
      available: boolean;
      status: string;
      activityPreferences?: string[];
      location?: {
        coordinates: [number, number];
        radius: number;
      };
      expirationMinutes?: number;
    }) => {
      try {
        // Broadcast availability change to roam discovery room
        socket.to('roam_discovery').emit('companion_availability_changed', {
          userId: data.userId,
          available: data.available,
          status: data.status,
          activityPreferences: data.activityPreferences,
          location: data.location,
          expiresAt: data.expirationMinutes ? 
            new Date(Date.now() + data.expirationMinutes * 60000) : null,
          timestamp: new Date()
        });

        // Send confirmation to broadcaster
        socket.emit('availability_broadcast_sent', {
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('availability_broadcast_error', {
          error: error.message,
          timestamp: new Date()
        });
      }
    });

    // Handle companion discovery updates
    socket.on('request_nearby_companions', async (data: {
      location: {
        coordinates: [number, number];
        radius: number;
      };
      activityPreferences?: string[];
    }) => {
      try {
        // Import RoamService dynamically
        const { RoamService } = await import('../../modes/roam/roamService');
        
        // Get nearby available companions
        const companions = await RoamService.getNearbyAvailableCompanions(
          socket.userId!,
          {
            latitude: data.location.coordinates[1],
            longitude: data.location.coordinates[0]
          },
          data.activityPreferences
        );

        socket.emit('nearby_companions_update', {
          companions,
          location: data.location,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('nearby_companions_error', {
          error: error.message,
          timestamp: new Date()
        });
      }
    });

    // Real-time activity coordination features for task 10.2

    // Handle live activity status updates during activities
    socket.on('live_activity_update', async (data: {
      matchId: string;
      activityId: string;
      status: 'starting' | 'in-progress' | 'paused' | 'resumed' | 'completed' | 'cancelled';
      location?: {
        coordinates: [number, number];
        accuracy: number;
      };
      notes?: string;
      photos?: string[];
    }) => {
      try {
        // Broadcast live activity update to match chat
        socket.to(`chat_${data.matchId}`).emit('live_activity_status_update', {
          matchId: data.matchId,
          activityId: data.activityId,
          status: data.status,
          updatedBy: socket.userId,
          location: data.location,
          notes: data.notes,
          photos: data.photos,
          timestamp: new Date()
        });

        // Send confirmation to updater
        socket.emit('live_activity_update_sent', {
          matchId: data.matchId,
          activityId: data.activityId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('live_activity_update_error', {
          error: error.message,
          matchId: data.matchId,
          activityId: data.activityId,
          timestamp: new Date()
        });
      }
    });

    // Handle real-time activity planning collaboration
    socket.on('collaborative_planning', async (data: {
      matchId: string;
      planningAction: 'suggest_time' | 'suggest_location' | 'add_note' | 'share_idea';
      planningData: {
        suggestedTime?: Date;
        suggestedLocation?: {
          name: string;
          address: string;
          coordinates: [number, number];
        };
        note?: string;
        idea?: string;
      };
    }) => {
      try {
        // Broadcast collaborative planning update to match chat
        socket.to(`chat_${data.matchId}`).emit('collaborative_planning_update', {
          matchId: data.matchId,
          planningAction: data.planningAction,
          planningData: data.planningData,
          contributedBy: socket.userId,
          timestamp: new Date()
        });

        // Send confirmation to contributor
        socket.emit('collaborative_planning_sent', {
          matchId: data.matchId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('collaborative_planning_error', {
          error: error.message,
          matchId: data.matchId,
          timestamp: new Date()
        });
      }
    });

    // Handle live location sharing during activities
    socket.on('live_location_update', async (data: {
      matchId: string;
      activityId: string;
      location: {
        coordinates: [number, number];
        accuracy: number;
        heading?: number;
        speed?: number;
      };
      shareType: 'continuous' | 'checkpoint' | 'arrival' | 'departure';
      message?: string;
    }) => {
      try {
        // Broadcast live location update to match chat
        socket.to(`chat_${data.matchId}`).emit('live_location_update', {
          matchId: data.matchId,
          activityId: data.activityId,
          location: data.location,
          shareType: data.shareType,
          sharedBy: socket.userId,
          message: data.message,
          timestamp: new Date()
        });

        // Send confirmation to sharer
        socket.emit('live_location_update_sent', {
          matchId: data.matchId,
          activityId: data.activityId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('live_location_update_error', {
          error: error.message,
          matchId: data.matchId,
          activityId: data.activityId,
          timestamp: new Date()
        });
      }
    });

    // Handle activity coordination messages
    socket.on('activity_coordination_message', async (data: {
      matchId: string;
      activityId: string;
      messageType: 'logistics' | 'weather_update' | 'delay_notification' | 'arrival_eta' | 'preparation_reminder';
      content: string;
      metadata?: {
        weatherData?: any;
        etaMinutes?: number;
        delayMinutes?: number;
        preparationItems?: string[];
      };
    }) => {
      try {
        // Broadcast coordination message to match chat
        socket.to(`chat_${data.matchId}`).emit('activity_coordination_message', {
          matchId: data.matchId,
          activityId: data.activityId,
          messageType: data.messageType,
          content: data.content,
          metadata: data.metadata,
          sentBy: socket.userId,
          timestamp: new Date()
        });

        // Send confirmation to sender
        socket.emit('activity_coordination_message_sent', {
          matchId: data.matchId,
          activityId: data.activityId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('activity_coordination_message_error', {
          error: error.message,
          matchId: data.matchId,
          activityId: data.activityId,
          timestamp: new Date()
        });
      }
    });

    // Handle emergency broadcasting during activities
    socket.on('emergency_broadcast', async (data: {
      matchId: string;
      activityId?: string;
      emergencyType: 'medical' | 'safety' | 'lost' | 'accident' | 'harassment';
      location: {
        coordinates: [number, number];
        accuracy: number;
      };
      message: string;
      contactEmergencyServices?: boolean;
    }) => {
      try {
        // Immediate emergency broadcast to match chat
        socket.to(`chat_${data.matchId}`).emit('emergency_alert', {
          matchId: data.matchId,
          activityId: data.activityId,
          emergencyType: data.emergencyType,
          location: data.location,
          message: data.message,
          reportedBy: socket.userId,
          timestamp: new Date()
        });

        // Broadcast to user's personal room for emergency contacts
        io.to(`user_${socket.userId}`).emit('emergency_broadcast', {
          matchId: data.matchId,
          activityId: data.activityId,
          emergencyType: data.emergencyType,
          location: data.location,
          message: data.message,
          timestamp: new Date()
        });

        // If severe emergency, broadcast to roam discovery for immediate help
        if (['medical', 'safety', 'accident'].includes(data.emergencyType)) {
          io.to('roam_discovery').emit('public_emergency_alert', {
            emergencyType: data.emergencyType,
            location: data.location,
            message: 'Emergency assistance needed in your area',
            timestamp: new Date()
          });
        }

        // Send confirmation to reporter
        socket.emit('emergency_broadcast_sent', {
          matchId: data.matchId,
          success: true,
          emergencyId: `emergency_${Date.now()}`,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('emergency_broadcast_error', {
          error: error.message,
          matchId: data.matchId,
          timestamp: new Date()
        });
      }
    });

    // Handle activity room management for group activities
    socket.on('join_activity_room', (data: { activityId: string }) => {
      socket.join(`activity_${data.activityId}`);
      console.log(`User ${socket.userId} joined activity room ${data.activityId}`);
      
      // Notify others in the activity room
      socket.to(`activity_${data.activityId}`).emit('participant_joined_activity', {
        activityId: data.activityId,
        userId: socket.userId,
        timestamp: new Date()
      });
    });

    socket.on('leave_activity_room', (data: { activityId: string }) => {
      socket.leave(`activity_${data.activityId}`);
      console.log(`User ${socket.userId} left activity room ${data.activityId}`);
      
      // Notify others that participant left
      socket.to(`activity_${data.activityId}`).emit('participant_left_activity', {
        activityId: data.activityId,
        userId: socket.userId,
        timestamp: new Date()
      });
    });

    // Handle real-time activity feedback and rating
    socket.on('live_activity_feedback', async (data: {
      matchId: string;
      activityId: string;
      feedbackType: 'enjoying' | 'suggestion' | 'concern' | 'compliment';
      content: string;
      rating?: number; // 1-5 stars
    }) => {
      try {
        // Broadcast feedback to match chat
        socket.to(`chat_${data.matchId}`).emit('live_activity_feedback', {
          matchId: data.matchId,
          activityId: data.activityId,
          feedbackType: data.feedbackType,
          content: data.content,
          rating: data.rating,
          providedBy: socket.userId,
          timestamp: new Date()
        });

        // Send confirmation to feedback provider
        socket.emit('live_activity_feedback_sent', {
          matchId: data.matchId,
          activityId: data.activityId,
          success: true,
          timestamp: new Date()
        });

      } catch (error: any) {
        socket.emit('live_activity_feedback_error', {
          error: error.message,
          matchId: data.matchId,
          activityId: data.activityId,
          timestamp: new Date()
        });
      }
    });

    // Handle disconnect
    socket.on('disconnect', async () => {
      console.log(`User ${socket.userId} disconnected from chat`);
      
      // Update connection tracking
      activeConnections = Math.max(0, activeConnections - 1);
      
      // Notify all chat rooms that user is offline
      socket.rooms.forEach(room => {
        if (room.startsWith('chat_')) {
          socket.to(room).emit('user_offline', {
            userId: socket.userId,
            timestamp: new Date()
          });
        }
      });

      // Update roam availability to offline when disconnecting
      try {
        const { RoamService } = await import('../../modes/roam/roamService');
        await RoamService.updateAvailability(socket.userId!, { 
          available: false, 
          status: 'Offline' 
        }, io);
      } catch (error) {
        console.error('Error updating availability on disconnect:', error);
      }
    });

    // Handle errors
    socket.on('error', (error) => {
      console.error('Socket error:', error);
      socket.emit('error', {
        message: 'An error occurred',
        timestamp: new Date()
      });
    });
  });

  return io;

  // Helper methods for queue processing and load management
  async function shouldUseQueue(): Promise<boolean> {
    // Use queue if system is under high load
    const queueStats = messageQueue.getStats();
    const queueHealth = messageQueue.getHealthStatus();
    
    // Use queue if:
    // 1. More than 50 active connections
    // 2. More than 10 messages per second
    // 3. Queue is healthy and not overloaded
    return (activeConnections > 50 || 
            messagesPerSecond > 10 || 
            queueStats.queueLength > 0) && 
           queueHealth.healthy;
  }

  async function handleQueuedMessageResult(
    socket: AuthenticatedSocket, 
    chatId: string, 
    result: any
  ): Promise<void> {
    try {
      // Handle queued message result similar to real-time processing
      if (result.shouldBlock) {
        if (result.shadowResponse?.showAsDelivered) {
          socket.emit('message_sent', {
            messageId: 'queued_' + Date.now(),
            status: 'delivered',
            timestamp: new Date(),
            shadowDelivered: true,
            processedViaQueue: true
          });
        } else {
          socket.emit('message_blocked', {
            reason: 'Content policy violation',
            action: result.action,
            riskScore: result.riskScore,
            timestamp: new Date(),
            processedViaQueue: true
          });
        }
      } else {
        // Message passed filtering - would need to integrate with actual message sending
        socket.emit('message_sent', {
          messageId: 'queued_' + Date.now(),
          status: 'delivered',
          timestamp: new Date(),
          filtered: false,
          processedViaQueue: true
        });
      }
    } catch (error) {
      console.error('[SocketService] Failed to handle queued message result:', error);
      socket.emit('message_error', {
        error: 'Failed to process queued message',
        timestamp: new Date()
      });
    }
  }
}

// Helper function to emit notifications
export function emitNotification(io: SocketIOServer, userId: string, notification: any) {
  io.to(`user_${userId}`).emit('notification', {
    ...notification,
    timestamp: new Date()
  });
}

// Helper function to emit match notifications
export function emitMatchNotification(io: SocketIOServer, userId: string, matchData: any) {
  io.to(`user_${userId}`).emit('match_notification', {
    ...matchData,
    timestamp: new Date()
  });
}

// Helper function to emit like notifications
export function emitLikeNotification(io: SocketIOServer, userId: string, likeData: any) {
  io.to(`user_${userId}`).emit('like_notification', {
    ...likeData,
    message: "Someone likes you! 👀",
    timestamp: new Date()
  });
}

// Helper function to emit roam availability updates
export function emitRoamAvailabilityUpdate(io: SocketIOServer, availabilityData: any) {
  // Broadcast to roam discovery room
  io.to('roam_discovery').emit('companion_availability_update', {
    ...availabilityData,
    timestamp: new Date()
  });
}

// Helper function to emit roam match notifications
export function emitRoamMatchNotification(io: SocketIOServer, userId: string, matchData: any) {
  io.to(`user_${userId}`).emit('roam_match_notification', {
    ...matchData,
    message: "🎉 You found an activity companion!",
    timestamp: new Date()
  });
}

// Helper function to emit activity status updates
export function emitActivityStatusUpdate(io: SocketIOServer, matchId: string, statusData: any) {
  io.to(`chat_${matchId}`).emit('activity_status_changed', {
    ...statusData,
    timestamp: new Date()
  });
}

// Enhanced roam-specific helper functions for task 10.1

// Helper function to emit activity suggestions
export function emitActivitySuggestion(io: SocketIOServer, matchId: string, activityData: any) {
  io.to(`chat_${matchId}`).emit('activity_suggested', {
    ...activityData,
    timestamp: new Date()
  });
}

// Helper function to emit activity responses
export function emitActivityResponse(io: SocketIOServer, matchId: string, responseData: any) {
  io.to(`chat_${matchId}`).emit('activity_response_received', {
    ...responseData,
    timestamp: new Date()
  });
}

// Helper function to emit activity confirmations
export function emitActivityConfirmation(io: SocketIOServer, matchId: string, confirmationData: any) {
  io.to(`chat_${matchId}`).emit('activity_confirmed', {
    ...confirmationData,
    timestamp: new Date()
  });
}

// Helper function to emit location sharing
export function emitLocationShare(io: SocketIOServer, matchId: string, locationData: any) {
  io.to(`chat_${matchId}`).emit('location_shared', {
    ...locationData,
    timestamp: new Date()
  });
}

// Helper function to emit safety check-ins
export function emitSafetyCheckin(io: SocketIOServer, matchId: string, checkinData: any) {
  if (checkinData.status === 'emergency') {
    io.to(`chat_${matchId}`).emit('emergency_alert', {
      ...checkinData,
      timestamp: new Date()
    });
  } else {
    io.to(`chat_${matchId}`).emit('safety_checkin_received', {
      ...checkinData,
      timestamp: new Date()
    });
  }
}

// Helper function to emit enhanced availability updates
export function emitEnhancedAvailabilityUpdate(io: SocketIOServer, availabilityData: any) {
  io.to('roam_discovery').emit('companion_availability_changed', {
    ...availabilityData,
    timestamp: new Date()
  });
}

// Helper function to emit emergency broadcasts
export function emitEmergencyBroadcast(io: SocketIOServer, userId: string, emergencyData: any) {
  // Broadcast to user's personal room for emergency contacts
  io.to(`user_${userId}`).emit('emergency_broadcast', {
    ...emergencyData,
    timestamp: new Date()
  });
  
  // Also broadcast to roam discovery for immediate help
  io.to('roam_discovery').emit('emergency_alert_public', {
    ...emergencyData,
    timestamp: new Date()
  });
}

// Helper function to emit nearby companions updates
export function emitNearbyCompanionsUpdate(io: SocketIOServer, userId: string, companionsData: any) {
  io.to(`user_${userId}`).emit('nearby_companions_update', {
    ...companionsData,
    timestamp: new Date()
  });
}

// Real-time activity coordination helper functions for task 10.2

// Helper function to emit live activity status updates
export function emitLiveActivityStatusUpdate(io: SocketIOServer, matchId: string, statusData: any) {
  io.to(`chat_${matchId}`).emit('live_activity_status_update', {
    ...statusData,
    timestamp: new Date()
  });
}

// Helper function to emit collaborative planning updates
export function emitCollaborativePlanningUpdate(io: SocketIOServer, matchId: string, planningData: any) {
  io.to(`chat_${matchId}`).emit('collaborative_planning_update', {
    ...planningData,
    timestamp: new Date()
  });
}

// Helper function to emit live location updates
export function emitLiveLocationUpdate(io: SocketIOServer, matchId: string, locationData: any) {
  io.to(`chat_${matchId}`).emit('live_location_update', {
    ...locationData,
    timestamp: new Date()
  });
}

// Helper function to emit activity coordination messages
export function emitActivityCoordinationMessage(io: SocketIOServer, matchId: string, messageData: any) {
  io.to(`chat_${matchId}`).emit('activity_coordination_message', {
    ...messageData,
    timestamp: new Date()
  });
}

// Helper function to emit activity room notifications
export function emitActivityRoomNotification(io: SocketIOServer, activityId: string, notificationData: any) {
  io.to(`activity_${activityId}`).emit('activity_room_notification', {
    ...notificationData,
    timestamp: new Date()
  });
}

// Helper function to emit live activity feedback
export function emitLiveActivityFeedback(io: SocketIOServer, matchId: string, feedbackData: any) {
  io.to(`chat_${matchId}`).emit('live_activity_feedback', {
    ...feedbackData,
    timestamp: new Date()
  });
}

// Helper function to emit activity participant updates
export function emitActivityParticipantUpdate(io: SocketIOServer, activityId: string, participantData: any) {
  io.to(`activity_${activityId}`).emit('activity_participant_update', {
    ...participantData,
    timestamp: new Date()
  });
}

// Helper function to emit public emergency alerts for severe cases
export function emitPublicEmergencyAlert(io: SocketIOServer, emergencyData: any) {
  io.to('roam_discovery').emit('public_emergency_alert', {
    ...emergencyData,
    timestamp: new Date()
  });
}

// Socket service object for use by other services
export const socketService = {
  /**
   * Emit message to a specific user
   */
  emitToUser(userId: string, event: string, data: any) {
    if (globalIo) {
      globalIo.to(`user_${userId}`).emit(event, {
        ...data,
        timestamp: new Date()
      });
    } else {
      console.warn('Socket.IO not initialized, cannot emit to user');
    }
  },

  /**
   * Emit message to a chat room
   */
  emitToChat(chatId: string, event: string, data: any) {
    if (globalIo) {
      globalIo.to(`chat_${chatId}`).emit(event, {
        ...data,
        timestamp: new Date()
      });
    } else {
      console.warn('Socket.IO not initialized, cannot emit to chat');
    }
  },

  /**
   * Emit message to roam discovery room
   */
  emitToRoamDiscovery(event: string, data: any) {
    if (globalIo) {
      globalIo.to('roam_discovery').emit(event, {
        ...data,
        timestamp: new Date()
      });
    } else {
      console.warn('Socket.IO not initialized, cannot emit to roam discovery');
    }
  },

  /**
   * Get the global io instance
   */
  getIo(): SocketIOServer | null {
    return globalIo;
  }
};