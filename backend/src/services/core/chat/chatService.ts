import Chat, { IMessage } from '../../../models/Chat';
import Match from '../../../models/Match';
import User from '../../../models/User';
import mongoose from 'mongoose';
import { generateWingmanSuggestions, parseSlashCommand } from '../../ai/wingman/aiWingmanService';
import { ContentFilterService } from '../../filtering/contentFilter/ContentFilterService';
import { ConversationContext, MessageAnalysisRequest, Message } from '../../filtering/contentFilter/interfaces/DataInterfaces';
import { NotificationTriggerService } from '../../notifications/core/notificationTriggerService';
import { uploadImageToCloudinary, uploadVoiceToCloudinary } from '../../infrastructure/storage/fileUploadService';


// Helper function to check if users can see each other's full profiles in ninja mode
async function canSeeFullProfileInNinja(userAId: string, userBId: string): Promise<boolean> {
    try {
        const UserProfileReveal = (await import('../../../models/UserProfileReveal')).default;
        const reveal = await UserProfileReveal.findBetweenUsers(userAId, userBId, 'ninja');
        return !!(reveal && reveal.revealStatus === 'revealed');
    } catch (error) {
        console.error('Error checking ninja profile reveal status:', error);
        return false;
    }
}

export async function createChatRoomService(matchId: string) {
    try {
        // Check if match exists and is valid
        const match = await Match.findById(matchId).populate('userId targetUserId');
        if (!match || !match.isMatch) {
            throw new Error('Invalid match or not matched yet');
        }

        // Check if chat already exists
        const existingChat = await Chat.findOne({ matchId: new mongoose.Types.ObjectId(matchId) });
        if (existingChat) {
            return existingChat;
        }

        // Create mode-aware chat room
        const chatMode = match.mode || 'swipeSizzle';
        console.log(`[createChatRoomService] Creating chat room for match ${matchId} in ${chatMode} mode`);

        const chatData: any = {
            matchId: new mongoose.Types.ObjectId(matchId),
            participants: [match.userId, match.targetUserId],
            messages: [],
            isActive: true,
            mode: chatMode
        };

        // Add mode-specific chat features
        console.log(`[createChatRoomService] Configuring ${chatMode} mode features`);
        switch (match.mode) {
            case 'backdoor':
                console.log(`[createChatRoomService] Setting up Backdoor mode: encryption, screenshot protection, auto-delete`);
                chatData.encryptionKey = generateEncryptionKey();
                chatData.screenshotProtection = true;
                chatData.autoDeleteMessages = true;
                chatData.messageRetentionDays = 7;
                chatData.ghostMode = match.ghostMode || false;
                chatData.invisibleToOthers = true;
                break;

            case 'ninja':
                console.log(`[createChatRoomService] Setting up Ninja mode: anonymous chat, reveal mechanism`);
                chatData.anonymousChat = true;
                chatData.revealedChat = false;
                break;

            case 'roam':
                console.log(`[createChatRoomService] Setting up Roam mode: activity=${match.activityType}, companion=${match.companionType}`);
                chatData.activityChat = true;
                chatData.activityContext = match.activityType || 'general';
                chatData.friendZoneChat = match.companionType === 'friend-zone';
                break;

            default: // swipeSizzle
                console.log(`[createChatRoomService] Setting up SwipeSizzle mode: standard chat features`);
                break;
        }

        const newChat = new Chat(chatData);
        await newChat.save();
        return newChat;
    } catch (error) {
        console.error('Error creating chat room:', error);
        throw error;
    }
}

// Helper function to generate encryption key for backdoor chats
function generateEncryptionKey(): string {
    return require('crypto').randomBytes(32).toString('hex');
}

export async function sendMessageService(
    chatId: string,
    senderId: string,
    content: string,
    messageType: 'text' | 'emoji' | 'image' | 'gif' | 'voice' = 'text'
) {
    try {
        const chat = await Chat.findById(chatId);
        if (!chat) {
            throw new Error('Chat not found');
        }

        console.log(`[sendMessageService] Sending ${messageType} message in ${chat.mode} mode chat ${chatId}`);

        // Verify sender is participant
        if (!chat.participants.some(p => p.toString() === senderId)) {
            throw new Error('User not authorized to send messages in this chat');
        }

        // For ninja mode, check if chat has been accepted
        if (chat.mode === 'ninja' && !chat.chatAccepted) {
            throw new Error('Chat request must be accepted before sending messages');
        }

        // CONTENT FILTERING INTEGRATION - Analyze message before saving
        let shouldProceedWithMessage = true;
        let filterResult = null;

        try {
            console.log(`[sendMessageService] Running content filter analysis for ${messageType} message`);

            // Create content filter service instance
            const contentFilter = new ContentFilterService();

            // Build conversation context for better analysis with mode-specific information
            const conversationContext: ConversationContext = {
                conversationId: chatId,
                participants: chat.participants.map(p => p.toString()),
                messageHistory: chat.messages.slice(-10).map(msg => {
                    const message: Message = {
                        _id: msg._id?.toString(),
                        conversationId: chatId,
                        userId: msg.senderId.toString(),
                        message: msg.content,
                        timestamp: msg.timestamp,
                        messageType: msg.messageType || 'text'
                    };
                    return message;
                }),
                timeline: {
                    conversationId: chatId,
                    userId: senderId,
                    startTime: chat.createdAt || new Date(),
                    totalMessages: chat.messages.length,
                    userMessages: chat.messages.filter(m => m.senderId.toString() === senderId).length,
                    escalationEvents: []
                },
                riskLevel: 'LOW', // Will be determined by the filter
                lastActivity: new Date(),
                // Add mode-specific context
                mode: chat.mode,
                modeSpecificData: {
                    ...(chat.mode === 'backdoor' && {
                        screenshotProtection: chat.screenshotProtection,
                        ghostMode: chat.ghostMode,
                        autoDeleteMessages: chat.autoDeleteMessages
                    }),
                    ...(chat.mode === 'ninja' && {
                        anonymousChat: chat.anonymousChat,
                        revealedChat: chat.revealedChat
                    }),
                    ...(chat.mode === 'roam' && {
                        activityContext: chat.activityContext,
                        friendZoneChat: chat.friendZoneChat
                    })
                }
            };

            // Create analysis request
            const analysisRequest: MessageAnalysisRequest = {
                conversationId: chatId,
                userId: senderId,
                message: content,
                timestamp: new Date(),
                messageType,
                context: conversationContext
            };

            // Analyze the message with fallback mechanisms
            filterResult = await contentFilter.analyzeMessageWithFallback(analysisRequest);

            console.log(`[sendMessageService] Content filter result: ${filterResult.action} (risk: ${filterResult.riskScore})`);

            // Process the filter result
            await contentFilter.processFilterResult(filterResult, analysisRequest);

            // Determine if message should be blocked
            shouldProceedWithMessage = !filterResult.shouldBlock;

            // If message is blocked, handle shadow delivery
            if (filterResult.shouldBlock) {
                console.log(`[sendMessageService] Message blocked by content filter - implementing shadow delivery`);

                // For shadow delivery, we still create the message in sender's view
                // but don't actually deliver it to the recipient
                if (filterResult.shadowResponse?.showAsDelivered) {
                    // Create message in sender's local view only
                    const shadowMessage: IMessage = {
                        senderId: new mongoose.Types.ObjectId(senderId),
                        content,
                        messageType,
                        timestamp: new Date(),
                        status: 'sent', // Show as sent to sender
                        isFiltered: true, // Internal flag
                        filterReason: filterResult.action
                    };

                    // Add to sender's message history only (shadow delivery)
                    chat.messages.push(shadowMessage);
                    chat.lastMessage = {
                        content,
                        senderId: new mongoose.Types.ObjectId(senderId),
                        timestamp: new Date()
                    };

                    await chat.save();

                    // Return success to sender (they think message was sent)
                    const populatedChat = await Chat.findById(chatId)
                        .populate('messages.senderId', 'name profilePictures')
                        .populate('participants', 'name profilePictures');

                    const sentMessage = populatedChat?.messages[populatedChat.messages.length - 1];

                    return {
                        chat: populatedChat,
                        message: sentMessage,
                        filtered: true,
                        filterAction: filterResult.action
                    };
                } else {
                    // Immediate block - return error to sender
                    throw new Error('Message could not be sent. Please check your content and try again.');
                }
            }

        } catch (filterError) {
            console.error('[sendMessageService] Content filtering failed:', filterError);

            // If content filtering fails, we have two options:
            // 1. Allow message (fail-open) - safer for user experience
            // 2. Block message (fail-closed) - safer for platform
            // We'll fail-open but log the error for investigation
            console.warn('[sendMessageService] Content filter failed - allowing message with warning');
            shouldProceedWithMessage = true;
        }

        // If we reach here, the message should be processed normally
        if (shouldProceedWithMessage) {
            const newMessage: IMessage = {
                senderId: new mongoose.Types.ObjectId(senderId),
                content,
                messageType,
                timestamp: new Date(),
                status: 'sent'
            };

            chat.messages.push(newMessage);
            chat.lastMessage = {
                content,
                senderId: new mongoose.Types.ObjectId(senderId),
                timestamp: new Date()
            };

            await chat.save();
        }

        // Send message notification to other participants
        const recipientId = chat.participants.find(p => p.toString() !== senderId)?.toString();
        if (recipientId) {
            const sender = await User.findById(senderId).select('name');
            const messagePreview = content.length > 50 ? content.substring(0, 50) + '...' : content;
            await NotificationTriggerService.onNewMessage(
                chat,
                senderId,
                recipientId,
                messagePreview,
                sender?.name || 'Someone'
            );
        }

        // Return the message with populated sender info
        const populatedChat = await Chat.findById(chatId)
            .populate('messages.senderId', 'name profilePictures')
            .populate('participants', 'name profilePictures');

        const sentMessage = populatedChat?.messages[populatedChat.messages.length - 1];

        return {
            chat: populatedChat,
            message: sentMessage
        };
    } catch (error) {
        console.error('Error sending message:', error);
        throw error;
    }
}

export async function getChatHistoryService(
    chatId: string, 
    userId: string, 
    page = 1, 
    limit = 50,
    options: {
        applyAnonymity?: boolean;
    } = {}
) {
    try {
        const { applyAnonymity = false } = options;
        
        const chat = await Chat.findById(chatId)
            .populate('messages.senderId', 'name profilePictures')
            .populate('participants', 'name profilePictures');

        if (!chat) {
            throw new Error('Chat not found');
        }

        // Verify user is participant
        if (!chat.participants.some((p: any) => p._id.toString() === userId)) {
            throw new Error('User not authorized to view this chat');
        }

        // Paginate messages (newest first)
        const totalMessages = chat.messages.length;
        const skip = (page - 1) * limit;
        const messages = chat.messages
            .slice(Math.max(0, totalMessages - skip - limit), totalMessages - skip)
            .reverse(); // Show newest first

        // Check if this is ninja mode and if profiles are revealed
        let isNinjaRevealed = true; // Default to true for non-ninja modes
        if (chat.mode === 'ninja') {
            const otherParticipant = chat.participants.find((p: any) => p._id.toString() !== userId);
            if (otherParticipant) {
                isNinjaRevealed = await canSeeFullProfileInNinja(userId, otherParticipant._id.toString());
            }
        }

        // Apply anonymity logic if requested and in ninja mode
        const shouldApplyAnonymity = applyAnonymity && chat.mode === 'ninja' && !isNinjaRevealed;

        // Transform messages to include full media information and handle ninja anonymity
        const transformedMessages = messages.map((msg: any) => ({
            _id: msg._id,
            senderId: shouldApplyAnonymity ? null : msg.senderId, // Hide sender in ninja mode if not revealed
            content: msg.content,
            messageType: msg.messageType,
            timestamp: msg.timestamp,
            status: msg.status,
            isAISuggestion: msg.isAISuggestion,
            originalPrompt: msg.originalPrompt,
            isAnonymous: shouldApplyAnonymity, // Flag for anonymous messages

            // Include media information if present
            ...(msg.mediaUrl && { mediaUrl: msg.mediaUrl }),
            ...(msg.mediaPublicId && { mediaPublicId: msg.mediaPublicId }),
            ...(msg.imageWidth && { imageWidth: msg.imageWidth }),
            ...(msg.imageHeight && { imageHeight: msg.imageHeight }),
            ...(msg.voiceDuration && { voiceDuration: msg.voiceDuration }),
            ...(msg.voiceFormat && { voiceFormat: msg.voiceFormat })
        }));

        // Transform participants for ninja mode if anonymity is applied
        let transformedParticipants = chat.participants;
        if (shouldApplyAnonymity) {
            const { NinjaProfile } = await import('../../../models/NinjaProfile');
            transformedParticipants = await Promise.all(chat.participants.map(async (participant: any) => {
                if (participant._id.toString() === userId) {
                    return participant; // Keep current user's info
                }
                
                const ninjaProfile = await NinjaProfile.findOne({
                    userId: participant._id,
                    isActive: true
                });
                
                return {
                    _id: participant._id,
                    name: ninjaProfile?.anonymousName || 'Mystery Match',
                    profilePictures: [] // Hide pictures until revealed
                };
            }));
        }

        return {
            chat: {
                _id: chat._id,
                matchId: chat.matchId,
                participants: transformedParticipants,
                isActive: chat.isActive,
                mode: chat.mode,
                createdAt: chat.createdAt,
                updatedAt: chat.updatedAt,
                ...(chat.mode === 'ninja' && {
                    anonymousChat: chat.anonymousChat,
                    revealedChat: chat.revealedChat,
                    chatAccepted: chat.chatAccepted,
                    isRevealed: isNinjaRevealed
                })
            },
            messages: transformedMessages,
            pagination: {
                page,
                limit,
                total: totalMessages,
                hasMore: skip + limit < totalMessages
            }
        };
    } catch (error) {
        console.error('Error getting chat history:', error);
        throw error;
    }
}

export async function generateAISuggestionsService(
    chatId: string,
    userId: string,
    slashMessage: string
) {
    try {
        const chat = await Chat.findById(chatId).populate('participants', 'name gender');
        if (!chat) {
            throw new Error('Chat not found');
        }

        console.log(`[generateAISuggestionsService] Generating AI suggestions for ${chat.mode} mode chat with slash command: ${slashMessage}`);

        // Verify user is participant
        const currentUser = chat.participants.find((p: any) => p._id.toString() === userId);
        if (!currentUser) {
            throw new Error('User not authorized');
        }

        // Get the other participant
        const targetUser = chat.participants.find((p: any) => p._id.toString() !== userId);
        if (!targetUser) {
            throw new Error('Target user not found');
        }

        // Parse slash command
        const parsedCommand = parseSlashCommand(slashMessage);
        if (!parsedCommand.isValid) {
            throw new Error('Invalid slash command or unsupported emoji');
        }

        // Get recent conversation history for context
        const recentMessages = chat.messages
            .slice(-10) // Last 10 messages
            .map(msg => ({
                sender: msg.senderId.toString() === userId ? 'user' as const : 'match' as const,
                message: msg.content,
                timestamp: msg.timestamp
            }));

        // Generate AI suggestions
        const suggestions = await generateWingmanSuggestions({
            userMessage: slashMessage,
            conversationHistory: recentMessages,
            userGender: (currentUser as any).gender || 'Male',
            targetGender: (targetUser as any).gender || 'Female'
        });

        return {
            originalMessage: slashMessage,
            emoji: parsedCommand.emoji,
            text: parsedCommand.text,
            suggestions,
            mood: parsedCommand.emoji
        };
    } catch (error) {
        console.error('Error generating AI suggestions:', error);
        throw error;
    }
}

export async function markMessagesAsSeenService(chatId: string, userId: string) {
    try {
        const chat = await Chat.findById(chatId);
        if (!chat) {
            throw new Error('Chat not found');
        }

        // Verify user is participant
        if (!chat.participants.some(p => p.toString() === userId)) {
            throw new Error('User not authorized');
        }

        // Mark all messages from other participants as seen
        let updated = false;
        chat.messages.forEach(message => {
            if (message.senderId.toString() !== userId && message.status !== 'seen') {
                message.status = 'seen';
                updated = true;
            }
        });

        if (updated) {
            await chat.save();
        }

        return { success: true, updated };
    } catch (error) {
        console.error('Error marking messages as seen:', error);
        throw error;
    }
}

export async function getUserChatsService(
    userId: string, 
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    options: {
        acceptedOnly?: boolean;
        applyAnonymity?: boolean;
    } = {}
) {
    try {
        const { acceptedOnly = false, applyAnonymity = false } = options;
        console.log(`[getUserChatsService] Getting chats for user ${userId} in ${mode} mode (acceptedOnly: ${acceptedOnly}, applyAnonymity: ${applyAnonymity})`);

        const query: any = {
            participants: new mongoose.Types.ObjectId(userId),
            isActive: true,
            mode: mode  // Always require mode filter
        };

        // For ninja mode, optionally filter to only accepted chats
        if (mode === 'ninja' && acceptedOnly) {
            query.chatAccepted = true;
        }

        const chats = await Chat.find(query)
            .populate('participants', 'name profilePictures')
            .populate('lastMessage.senderId', 'name')
            .sort({ updatedAt: -1 });

        return await Promise.all(chats.map(async (chat) => {
            const otherParticipant = chat.participants.find((p: any) => p._id.toString() !== userId);
            const unreadCount = chat.messages.filter(
                msg => msg.senderId.toString() !== userId && msg.status !== 'seen'
            ).length;

            // Get the last message with media info if present
            const lastMessage = chat.lastMessage ? {
                ...chat.lastMessage,
                ...(chat.messages.length > 0 && {
                    messageType: chat.messages[chat.messages.length - 1].messageType,
                    mediaUrl: chat.messages[chat.messages.length - 1].mediaUrl,
                    imageWidth: chat.messages[chat.messages.length - 1].imageWidth,
                    imageHeight: chat.messages[chat.messages.length - 1].imageHeight,
                    voiceDuration: chat.messages[chat.messages.length - 1].voiceDuration,
                    voiceFormat: chat.messages[chat.messages.length - 1].voiceFormat
                })
            } : null;

            // Handle ninja mode participant display
            let participantInfo = otherParticipant;
            let isRevealed = true;
            
            if ((chat.mode === 'ninja' && applyAnonymity) || (chat.mode === 'ninja' && otherParticipant)) {
                isRevealed = await canSeeFullProfileInNinja(userId, otherParticipant?._id.toString() || '');
                if (!isRevealed && applyAnonymity) {
                    // Show anonymous info
                    const { NinjaProfile } = await import('../../../models/NinjaProfile');
                    const ninjaProfile = await NinjaProfile.findOne({
                        userId: otherParticipant?._id,
                        isActive: true
                    });
                    participantInfo = {
                        _id: otherParticipant?._id,
                        name: ninjaProfile?.anonymousName || 'Mystery Match',
                        profilePictures: [] // No pictures until revealed
                    } as any;
                }
            }

            return {
                _id: chat._id,
                matchId: chat.matchId,
                participant: participantInfo,
                lastMessage: lastMessage,
                unreadCount,
                updatedAt: chat.updatedAt,
                mode: chat.mode,

                // Include mode-specific data
                ...(chat.mode === 'backdoor' && {
                    screenshotProtection: chat.screenshotProtection,
                    ghostMode: chat.ghostMode,
                    autoDeleteMessages: chat.autoDeleteMessages
                }),
                ...(chat.mode === 'ninja' && {
                    anonymousChat: chat.anonymousChat,
                    revealedChat: chat.revealedChat,
                    chatAccepted: chat.chatAccepted,
                    isRevealed: isRevealed
                }),
                ...(chat.mode === 'roam' && {
                    activityContext: chat.activityContext,
                    friendZoneChat: chat.friendZoneChat
                })
            };
        }));
    } catch (error) {
        console.error('Error getting user chats:', error);
        throw error;
    }
}

export async function deleteChatService(chatId: string, userId: string) {
    try {
        const chat = await Chat.findById(chatId);
        if (!chat) {
            throw new Error('Chat not found');
        }

        // Verify user is participant
        if (!chat.participants.some(p => p.toString() === userId)) {
            throw new Error('User not authorized');
        }

        // Soft delete - mark as inactive
        chat.isActive = false;
        await chat.save();

        return { success: true, message: 'Chat deleted successfully' };
    } catch (error) {
        console.error('Error deleting chat:', error);
        throw error;
    }
}

export async function getChatByMatchIdService(matchId: string, userId: string) {
    try {
        const chat = await Chat.findOne({
            matchId: new mongoose.Types.ObjectId(matchId),
            participants: new mongoose.Types.ObjectId(userId)
        })
            .populate('participants', 'name profilePictures');

        if (!chat) {
            // Create chat if it doesn't exist
            return await createChatRoomService(matchId);
        }

        return chat;
    } catch (error) {
        console.error('Error getting chat by match ID:', error);
        throw error;
    }
}

// NEW: Get user chats by mode
export async function getUserChatsByModeService(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle'
) {
    try {
        console.log(`[getUserChatsByModeService] Fetching chats for user ${userId} specifically in ${mode} mode`);

        const chats = await Chat.find({
            participants: new mongoose.Types.ObjectId(userId),
            mode: mode,
            isActive: true
        })
            .populate('participants', 'name profilePictures')
            .populate('matchId')
            .sort({ updatedAt: -1 });

        console.log(`[getUserChatsByModeService] Found ${chats.length} chats in ${mode} mode for user ${userId}`);

        return await Promise.all(chats.map(async (chat) => {
            const otherParticipant = chat.participants.find(
                (p: any) => p._id.toString() !== userId
            );

            // Get the last message with media info if present
            const lastMessage = chat.lastMessage ? {
                ...chat.lastMessage,
                ...(chat.messages.length > 0 && {
                    messageType: chat.messages[chat.messages.length - 1].messageType,
                    mediaUrl: chat.messages[chat.messages.length - 1].mediaUrl,
                    imageWidth: chat.messages[chat.messages.length - 1].imageWidth,
                    imageHeight: chat.messages[chat.messages.length - 1].imageHeight,
                    voiceDuration: chat.messages[chat.messages.length - 1].voiceDuration,
                    voiceFormat: chat.messages[chat.messages.length - 1].voiceFormat
                })
            } : null;

            // Handle ninja mode participant display
            let otherUserInfo = otherParticipant;
            let isRevealed = true;
            if (mode === 'ninja' && otherParticipant) {
                isRevealed = await canSeeFullProfileInNinja(userId, otherParticipant._id.toString());
                if (!isRevealed) {
                    // Show anonymous info
                    const { NinjaProfile } = await import('../../../models/NinjaProfile');
                    const ninjaProfile = await NinjaProfile.findOne({
                        userId: otherParticipant._id,
                        isActive: true
                    });
                    otherUserInfo = {
                        _id: otherParticipant._id,
                        name: ninjaProfile?.anonymousName || 'Mystery Match',
                        profilePictures: [] // No pictures until revealed
                    } as any;
                }
            }

            return {
                _id: chat._id,
                matchId: chat.matchId,
                mode: chat.mode,
                otherUser: otherUserInfo,
                lastMessage: lastMessage,
                isActive: chat.isActive,
                updatedAt: chat.updatedAt,

                // Mode-specific data
                ...(mode === 'backdoor' && {
                    screenshotProtection: chat.screenshotProtection,
                    ghostMode: chat.ghostMode,
                    autoDeleteMessages: chat.autoDeleteMessages
                }),
                ...(mode === 'ninja' && {
                    anonymousChat: chat.anonymousChat,
                    revealedChat: chat.revealedChat,
                    revealedAt: chat.revealedAt,
                    isRevealed: isRevealed
                }),
                ...(mode === 'roam' && {
                    activityContext: chat.activityContext,
                    friendZoneChat: chat.friendZoneChat
                })
            };
        }));
    } catch (error) {
        console.error('Error getting user chats by mode:', error);
        throw error;
    }
}

// NEW: Get all user chats across all modes
export async function getAllUserChatsService(userId: string) {
    try {
        console.log(`[getAllUserChatsService] Fetching comprehensive chat breakdown for user ${userId} across all modes`);

        const allModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
        const chatsByMode: any = {};

        for (const mode of allModes) {
            console.log(`[getAllUserChatsService] Processing ${mode} mode chats...`);
            chatsByMode[mode] = await getUserChatsByModeService(userId, mode as any);
        }

        // Also get total counts
        const totalCounts = await Chat.aggregate([
            {
                $match: {
                    participants: new mongoose.Types.ObjectId(userId),
                    isActive: true
                }
            },
            {
                $group: {
                    _id: '$mode',
                    count: { $sum: 1 }
                }
            }
        ]);

        const result = {
            chatsByMode,
            totalCounts: totalCounts.reduce((acc, curr) => {
                acc[curr._id] = curr.count;
                return acc;
            }, {} as any)
        };

        console.log(`[getAllUserChatsService] Chat breakdown complete:`, JSON.stringify(result.totalCounts, null, 2));

        return result;
    } catch (error) {
        console.error('Error getting all user chats:', error);
        throw error;
    }
}

// NEW: Send image message
export async function sendImageMessageService(
    chatId: string,
    senderId: string,
    imageFile: Express.Multer.File,
    caption: string = ''
) {
    try {
        console.log(`[sendImageMessageService] Starting image message upload:`, {
            chatId,
            senderId,
            fileName: imageFile?.originalname,
            fileSize: imageFile?.size,
            mimeType: imageFile?.mimetype,
            hasBuffer: !!imageFile?.buffer,
            caption: caption || 'No caption'
        });

        const chat = await Chat.findById(chatId);
        if (!chat) {
            console.error(`[sendImageMessageService] Chat not found: ${chatId}`);
            throw new Error('Chat not found');
        }

        console.log(`[sendImageMessageService] Chat found - mode: ${chat.mode}, participants: ${chat.participants.length}`);

        // Verify sender is participant
        if (!chat.participants.some(p => p.toString() === senderId)) {
            console.error(`[sendImageMessageService] User ${senderId} not authorized for chat ${chatId}`);
            throw new Error('User not authorized to send messages in this chat');
        }

        // Validate image file
        if (!imageFile || !imageFile.buffer) {
            console.error(`[sendImageMessageService] Invalid image file:`, {
                hasFile: !!imageFile,
                hasBuffer: !!imageFile?.buffer,
                size: imageFile?.size
            });
            throw new Error('Invalid image file provided');
        }

        console.log(`[sendImageMessageService] Starting Cloudinary upload for image file...`);

        // Upload image to Cloudinary
        let uploadResult;
        try {
            console.log(`[sendImageMessageService] Uploading to Cloudinary folder: chat-images/${chat.mode}`);
            uploadResult = await uploadImageToCloudinary(
                imageFile.buffer,
                imageFile.originalname,
                `chat-images/${chat.mode}`
            );
            console.log(`[sendImageMessageService] Cloudinary upload successful:`, {
                url: uploadResult.url,
                publicId: uploadResult.publicId,
                width: uploadResult.width,
                height: uploadResult.height,
                fileSize: uploadResult.bytes
            });
        } catch (uploadError: any) {
            console.error(`[sendImageMessageService] Cloudinary upload failed:`, {
                error: uploadError?.message || 'Unknown upload error',
                stack: uploadError?.stack,
                imageFileInfo: {
                    size: imageFile.size,
                    mimetype: imageFile.mimetype,
                    originalname: imageFile.originalname
                }
            });
            throw new Error(`Image upload failed: ${uploadError?.message || 'Unknown error'}`);
        }

        const newMessage: IMessage = {
            senderId: new mongoose.Types.ObjectId(senderId),
            content: caption || 'Photo',
            messageType: 'image',
            timestamp: new Date(),
            status: 'sent',
            mediaUrl: uploadResult.url,
            mediaPublicId: uploadResult.publicId,
            imageWidth: uploadResult.width,
            imageHeight: uploadResult.height
        };

        console.log(`[sendImageMessageService] Created image message object:`, {
            messageType: newMessage.messageType,
            hasMediaUrl: !!newMessage.mediaUrl,
            dimensions: `${newMessage.imageWidth}x${newMessage.imageHeight}`,
            content: newMessage.content
        });

        console.log('DEBUG: About to push image message with messageType:', newMessage.messageType);

        try {
            chat.messages.push(newMessage);
            chat.lastMessage = {
                content: caption || '📷 Photo',
                senderId: new mongoose.Types.ObjectId(senderId),
                timestamp: new Date()
            };

            console.log(`[sendImageMessageService] Saving chat with ${chat.messages.length} messages...`);
            await chat.save();
            console.log(`[sendImageMessageService] Chat saved successfully`);

            // Debug: Check what was actually saved
            const savedChat = await Chat.findById(chatId);
            const lastMessage = savedChat?.messages[savedChat.messages.length - 1];
            console.log('DEBUG: Saved image message details:', {
                messageType: lastMessage?.messageType,
                hasMediaUrl: !!lastMessage?.mediaUrl,
                mediaUrl: lastMessage?.mediaUrl?.substring(0, 50) + '...',
                dimensions: `${lastMessage?.imageWidth}x${lastMessage?.imageHeight}`,
                content: lastMessage?.content
            });
        } catch (saveError: any) {
            console.error(`[sendImageMessageService] Error saving chat:`, {
                error: saveError?.message || 'Unknown save error',
                stack: saveError?.stack,
                chatId,
                messageCount: chat.messages.length
            });
            throw new Error(`Failed to save image message: ${saveError?.message || 'Unknown error'}`);
        }

        // Send notification to other participants
        const recipientId = chat.participants.find(p => p.toString() !== senderId)?.toString();
        if (recipientId) {
            try {
                console.log(`[sendImageMessageService] Sending notification to recipient: ${recipientId}`);
                const sender = await User.findById(senderId).select('name');
                await NotificationTriggerService.onNewMessage(
                    chat,
                    senderId,
                    recipientId,
                    '📷 Photo',
                    sender?.name || 'Someone'
                );
                console.log(`[sendImageMessageService] Notification sent successfully`);
            } catch (notificationError: any) {
                console.error(`[sendImageMessageService] Notification failed:`, notificationError?.message || 'Unknown notification error');
                // Don't throw - message was saved successfully
            }
        } else {
            console.log(`[sendImageMessageService] No recipient found for notification`);
        }

        // Return the message with populated sender info
        try {
            console.log(`[sendImageMessageService] Populating chat data for return...`);
            const populatedChat = await Chat.findById(chatId)
                .populate('messages.senderId', 'name profilePictures')
                .populate('participants', 'name profilePictures');

            const sentMessage = populatedChat?.messages[populatedChat.messages.length - 1];

            console.log(`[sendImageMessageService] Image message sent successfully:`, {
                messageId: sentMessage?._id,
                messageType: sentMessage?.messageType,
                hasMediaUrl: !!sentMessage?.mediaUrl,
                dimensions: `${sentMessage?.imageWidth}x${sentMessage?.imageHeight}`
            });

            return {
                chat: populatedChat,
                message: sentMessage,
                imageUrl: uploadResult.url
            };
        } catch (populateError: any) {
            console.error(`[sendImageMessageService] Error populating chat data:`, populateError?.message || 'Unknown populate error');
            throw new Error(`Failed to retrieve sent image message: ${populateError?.message || 'Unknown error'}`);
        }
    } catch (error: any) {
        console.error(`[sendImageMessageService] Complete error details:`, {
            message: error?.message || 'Unknown error',
            stack: error?.stack,
            chatId,
            senderId,
            imageFileInfo: imageFile ? {
                originalname: imageFile.originalname,
                size: imageFile.size,
                mimetype: imageFile.mimetype,
                hasBuffer: !!imageFile.buffer
            } : 'No image file provided',
            caption
        });
        throw error;
    }
}

// NEW: Send voice message
export async function sendVoiceMessageService(
    chatId: string,
    senderId: string,
    voiceFile: Express.Multer.File
) {
    try {
        console.log(`[sendVoiceMessageService] Starting voice message upload:`, {
            chatId,
            senderId,
            fileName: voiceFile?.originalname,
            fileSize: voiceFile?.size,
            mimeType: voiceFile?.mimetype,
            hasBuffer: !!voiceFile?.buffer
        });

        const chat = await Chat.findById(chatId);
        if (!chat) {
            console.error(`[sendVoiceMessageService] Chat not found: ${chatId}`);
            throw new Error('Chat not found');
        }

        console.log(`[sendVoiceMessageService] Chat found - mode: ${chat.mode}, participants: ${chat.participants.length}`);

        // Verify sender is participant
        if (!chat.participants.some(p => p.toString() === senderId)) {
            console.error(`[sendVoiceMessageService] User ${senderId} not authorized for chat ${chatId}`);
            throw new Error('User not authorized to send messages in this chat');
        }

        // Validate voice file
        if (!voiceFile || !voiceFile.buffer) {
            console.error(`[sendVoiceMessageService] Invalid voice file:`, {
                hasFile: !!voiceFile,
                hasBuffer: !!voiceFile?.buffer,
                size: voiceFile?.size
            });
            throw new Error('Invalid voice file provided');
        }

        console.log(`[sendVoiceMessageService] Starting Cloudinary upload for voice file...`);

        // Upload voice to Cloudinary
        let uploadResult;
        try {
            console.log(`[sendVoiceMessageService] Uploading to Cloudinary folder: voice-messages/${chat.mode}`);
            uploadResult = await uploadVoiceToCloudinary(
                voiceFile.buffer,
                voiceFile.originalname,
                `voice-messages/${chat.mode}`
            );
            console.log(`[sendVoiceMessageService] Cloudinary upload successful:`, {
                url: uploadResult.url,
                publicId: uploadResult.publicId,
                duration: uploadResult.duration,
                format: uploadResult.format,
                fileSize: uploadResult.bytes
            });
        } catch (uploadError: any) {
            console.error(`[sendVoiceMessageService] Cloudinary upload failed:`, {
                error: uploadError?.message || 'Unknown upload error',
                stack: uploadError?.stack,
                voiceFileInfo: {
                    size: voiceFile.size,
                    mimetype: voiceFile.mimetype,
                    originalname: voiceFile.originalname
                }
            });
            throw new Error(`Voice upload failed: ${uploadError?.message || 'Unknown error'}`);
        }

        const newMessage: IMessage = {
            senderId: new mongoose.Types.ObjectId(senderId),
            content: 'Voice message',
            messageType: 'voice',
            timestamp: new Date(),
            status: 'sent',
            mediaUrl: uploadResult.url,
            mediaPublicId: uploadResult.publicId,
            voiceDuration: uploadResult.duration,
            voiceFormat: uploadResult.format
        };

        console.log(`[sendVoiceMessageService] Created voice message object:`, {
            messageType: newMessage.messageType,
            hasMediaUrl: !!newMessage.mediaUrl,
            duration: newMessage.voiceDuration,
            format: newMessage.voiceFormat
        });

        console.log('DEBUG: About to push voice message with messageType:', newMessage.messageType);

        try {
            chat.messages.push(newMessage);
            chat.lastMessage = {
                content: '🎵 Voice message',
                senderId: new mongoose.Types.ObjectId(senderId),
                timestamp: new Date()
            };

            console.log(`[sendVoiceMessageService] Saving chat with ${chat.messages.length} messages...`);
            await chat.save();
            console.log(`[sendVoiceMessageService] Chat saved successfully`);

            // Debug: Check what was actually saved
            const savedChat = await Chat.findById(chatId);
            const lastMessage = savedChat?.messages[savedChat.messages.length - 1];
            console.log('DEBUG: Saved voice message details:', {
                messageType: lastMessage?.messageType,
                hasMediaUrl: !!lastMessage?.mediaUrl,
                mediaUrl: lastMessage?.mediaUrl?.substring(0, 50) + '...',
                duration: lastMessage?.voiceDuration,
                format: lastMessage?.voiceFormat
            });
        } catch (saveError: any) {
            console.error(`[sendVoiceMessageService] Error saving chat:`, {
                error: saveError?.message || 'Unknown save error',
                stack: saveError?.stack,
                chatId,
                messageCount: chat.messages.length
            });
            throw new Error(`Failed to save voice message: ${saveError?.message || 'Unknown error'}`);
        }

        // Send notification to other participants
        const recipientId = chat.participants.find(p => p.toString() !== senderId)?.toString();
        if (recipientId) {
            try {
                console.log(`[sendVoiceMessageService] Sending notification to recipient: ${recipientId}`);
                const sender = await User.findById(senderId).select('name');
                await NotificationTriggerService.onNewMessage(
                    chat,
                    senderId,
                    recipientId,
                    '🎵 Voice message',
                    sender?.name || 'Someone'
                );
                console.log(`[sendVoiceMessageService] Notification sent successfully`);
            } catch (notificationError: any) {
                console.error(`[sendVoiceMessageService] Notification failed:`, notificationError?.message || 'Unknown notification error');
                // Don't throw - message was saved successfully
            }
        } else {
            console.log(`[sendVoiceMessageService] No recipient found for notification`);
        }

        // Return the message with populated sender info
        try {
            console.log(`[sendVoiceMessageService] Populating chat data for return...`);
            const populatedChat = await Chat.findById(chatId)
                .populate('messages.senderId', 'name profilePictures')
                .populate('participants', 'name profilePictures');

            const sentMessage = populatedChat?.messages[populatedChat.messages.length - 1];

            console.log(`[sendVoiceMessageService] Voice message sent successfully:`, {
                messageId: sentMessage?._id,
                messageType: sentMessage?.messageType,
                hasMediaUrl: !!sentMessage?.mediaUrl,
                voiceDuration: sentMessage?.voiceDuration
            });

            return {
                chat: populatedChat,
                message: sentMessage,
                voiceUrl: uploadResult.url,
                duration: uploadResult.duration
            };
        } catch (populateError: any) {
            console.error(`[sendVoiceMessageService] Error populating chat data:`, populateError?.message || 'Unknown populate error');
            throw new Error(`Failed to retrieve sent voice message: ${populateError?.message || 'Unknown error'}`);
        }
    } catch (error: any) {
        console.error(`[sendVoiceMessageService] Complete error details:`, {
            message: error?.message || 'Unknown error',
            stack: error?.stack,
            chatId,
            senderId,
            voiceFileInfo: voiceFile ? {
                originalname: voiceFile.originalname,
                size: voiceFile.size,
                mimetype: voiceFile.mimetype,
                hasBuffer: !!voiceFile.buffer
            } : 'No voice file provided'
        });
        throw error;
    }
}

// ============================================================================
// NINJA MODE SPECIFIC CHAT METHODS (Migrated from NinjaService)
// ============================================================================

/**
 * Get ninja chats with anonymity handling (only accepted chats)
 * This replaces the ninja-specific getNinjaChats method
 */
export async function getNinjaChatsService(userId: string) {
    try {
        console.log(`[getNinjaChatsService] Getting ninja chats for user ${userId} (accepted only)`);
        
        return await getUserChatsService(userId, 'ninja', {
            acceptedOnly: true,
            applyAnonymity: true
        });
    } catch (error) {
        console.error('Error getting ninja chats:', error);
        throw error;
    }
}

/**
 * Get ninja chat history with anonymity handling
 * This replaces the ninja-specific getNinjaChatHistory method
 */
export async function getNinjaChatHistoryService(
    userId: string, 
    chatId: string, 
    page = 1, 
    limit = 50
) {
    try {
        console.log(`[getNinjaChatHistoryService] Getting ninja chat history for chat ${chatId}, user ${userId}`);
        
        // First verify this is a ninja chat and user is authorized
        const chat = await Chat.findById(chatId);
        if (!chat) {
            throw new Error('Chat not found');
        }
        
        if (chat.mode !== 'ninja') {
            throw new Error('This is not a ninja chat');
        }
        
        if (!chat.participants.some((p: any) => p.toString() === userId)) {
            throw new Error('User not authorized for this chat');
        }
        
        return await getChatHistoryService(chatId, userId, page, limit, {
            applyAnonymity: true
        });
    } catch (error) {
        console.error('Error getting ninja chat history:', error);
        throw error;
    }
}

/**
 * Check if user can see full profile in ninja mode
 * Helper function for ninja anonymity logic
 */
export async function canSeeFullProfileInNinjaService(userAId: string, userBId: string): Promise<boolean> {
    return await canSeeFullProfileInNinja(userAId, userBId);
}