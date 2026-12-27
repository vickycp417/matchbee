import Chat, { IMessage } from '../../models/Chat';
import Match from '../../models/Match';
import User from '../../models/User';
import mongoose from 'mongoose';
import { generateWingmanSuggestions, parseSlashCommand } from '../ai/wingman/aiWingmanService';
import { ContentFilterService } from '../filtering/contentFilter/ContentFilterService';
import { ConversationContext, MessageAnalysisRequest, Message } from '../filtering/contentFilter/interfaces/DataInterfaces';
import { NotificationTriggerService } from '../notifications/core/notificationTriggerService';
import { uploadImageToCloudinary, uploadVoiceToCloudinary } from '../infrastructure/storage/fileUploadService';
import MessageEncryptionService from '../security/messageEncryption';

// Helper function to check if users can see each other's full profiles in ninja mode
async function canSeeFullProfileInNinja(userAId: string, userBId: string): Promise<boolean> {
    try {
        const UserProfileReveal = (await import('../../models/UserProfileReveal')).default;
        const reveal = await UserProfileReveal.findBetweenUsers(userAId, userBId, 'ninja');
        return !!(reveal && reveal.revealStatus === 'revealed');
    } catch (error) {
        console.error('Error checking ninja profile reveal status:', error);
        return false;
    }
}

// Helper function to generate encryption key for backdoor chats
function generateEncryptionKey(): string {
    return require('crypto').randomBytes(32).toString('hex');
}

export async function createChatRoomService(matchId: string) {
    try {
        const match = await Match.findById(matchId).populate('userId targetUserId');
        if (!match || !match.isMatch) {
            throw new Error('Invalid match or not matched yet');
        }

        const existingChat = await Chat.findOne({ matchId: new mongoose.Types.ObjectId(matchId) });
        if (existingChat) {
            return existingChat;
        }

        const chatMode = match.mode || 'swipeSizzle';
        console.log(`[createChatRoomService] Creating chat room for match ${matchId} in ${chatMode} mode`);

        const chatData: any = {
            matchId: new mongoose.Types.ObjectId(matchId),
            participants: [match.userId, match.targetUserId],
            messages: [],
            isActive: true,
            mode: chatMode
        };

        switch (match.mode) {
            case 'backdoor':
                console.log(`[createChatRoomService] Setting up Backdoor mode`);
                chatData.encryptionKey = generateEncryptionKey();
                chatData.screenshotProtection = true;
                chatData.autoDeleteMessages = true;
                chatData.messageRetentionDays = 7;
                chatData.ghostMode = match.ghostMode || false;
                chatData.invisibleToOthers = true;
                break;

            case 'ninja':
                console.log(`[createChatRoomService] Setting up Ninja mode`);
                chatData.anonymousChat = true;
                chatData.revealedChat = false;
                break;

            case 'roam':
                console.log(`[createChatRoomService] Setting up Roam mode`);
                chatData.activityChat = true;
                chatData.activityContext = match.activityType || 'general';
                chatData.friendZoneChat = match.companionType === 'friend-zone';
                break;

            default:
                console.log(`[createChatRoomService] Setting up SwipeSizzle mode`);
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

        if (!chat.participants.some(p => p.toString() === senderId)) {
            throw new Error('User not authorized to send messages in this chat');
        }

        if (chat.mode === 'ninja' && !chat.chatAccepted) {
            throw new Error('Chat request must be accepted before sending messages');
        }

        let shouldProceedWithMessage = true;
        let filterResult = null;

        try {
            console.log(`[sendMessageService] Running content filter analysis`);
            const contentFilter = new ContentFilterService();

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
                riskLevel: 'LOW',
                lastActivity: new Date(),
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

            const analysisRequest: MessageAnalysisRequest = {
                conversationId: chatId,
                userId: senderId,
                message: content,
                timestamp: new Date(),
                messageType,
                context: conversationContext
            };

            filterResult = await contentFilter.analyzeMessageWithFallback(analysisRequest);
            console.log(`[sendMessageService] Content filter result: ${filterResult.action}`);

            await contentFilter.processFilterResult(filterResult, analysisRequest);
            shouldProceedWithMessage = !filterResult.shouldBlock;

            if (filterResult.shouldBlock) {
                console.log(`[sendMessageService] Message blocked by content filter`);

                if (filterResult.shadowResponse?.showAsDelivered) {
                    const shadowMessage: IMessage = {
                        senderId: new mongoose.Types.ObjectId(senderId),
                        content,
                        messageType,
                        timestamp: new Date(),
                        status: 'sent',
                        isFiltered: true,
                        filterReason: filterResult.action
                    };

                    chat.messages.push(shadowMessage);
                    chat.lastMessage = {
                        content,
                        senderId: new mongoose.Types.ObjectId(senderId),
                        timestamp: new Date()
                    };

                    await chat.save();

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
                    throw new Error('Message could not be sent. Please check your content and try again.');
                }
            }

        } catch (filterError) {
            console.error('[sendMessageService] Content filtering failed:', filterError);
            console.warn('[sendMessageService] Content filter failed - allowing message with warning');
            shouldProceedWithMessage = true;
        }

        if (shouldProceedWithMessage) {
            const encryptedContent = messageType === 'text' || messageType === 'emoji' 
                  ? (MessageEncryptionService.encrypt(content) as any)
                  : content;
            
            const newMessage: IMessage = {
                senderId: new mongoose.Types.ObjectId(senderId),
                content: encryptedContent,
                messageType,
                timestamp: new Date(),
                status: 'sent'
            };

            chat.messages.push(newMessage);
            chat.lastMessage = {
                content: '🔐 Encrypted message',
                senderId: new mongoose.Types.ObjectId(senderId),
                timestamp: new Date()
            };

            await chat.save();
        }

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

        if (!chat.participants.some((p: any) => p._id.toString() === userId)) {
            throw new Error('User not authorized to view this chat');
        }

        const totalMessages = chat.messages.length;
        const skip = (page - 1) * limit;
        const messages = chat.messages
            .slice(Math.max(0, totalMessages - skip - limit), totalMessages - skip)
            .reverse();

        let isNinjaRevealed = true;
        if (chat.mode === 'ninja') {
            const otherParticipant = chat.participants.find((p: any) => p._id.toString() !== userId);
            if (otherParticipant) {
                isNinjaRevealed = await canSeeFullProfileInNinja(userId, otherParticipant._id.toString());
            }
        }

        const shouldApplyAnonymity = applyAnonymity && chat.mode === 'ninja' && !isNinjaRevealed;

        const transformedMessages = messages.map((msg: any) => {
            // Decrypt message content if it's encrypted
            let decryptedContent = msg.content;
            if (msg.messageType === 'text' || msg.messageType === 'emoji') {
                try {
                    if (typeof msg.content === 'object' && msg.content.encryptedContent) {
                        decryptedContent = MessageEncryptionService.decrypt(msg.content);
                    }
                } catch (error) {
                    console.error(`Failed to decrypt message ${msg._id}:`, error);
                    decryptedContent = '⚠️ Failed to decrypt message';
                }
            }

            return {
                _id: msg._id,
                senderId: shouldApplyAnonymity ? null : msg.senderId,
                content: decryptedContent,
                messageType: msg.messageType,
                timestamp: msg.timestamp,
                status: msg.status,
                isAISuggestion: msg.isAISuggestion,
                originalPrompt: msg.originalPrompt,
                isAnonymous: shouldApplyAnonymity,
                ...(msg.mediaUrl && { mediaUrl: msg.mediaUrl }),
                ...(msg.mediaPublicId && { mediaPublicId: msg.mediaPublicId }),
                ...(msg.imageWidth && { imageWidth: msg.imageWidth }),
                ...(msg.imageHeight && { imageHeight: msg.imageHeight }),
                ...(msg.voiceDuration && { voiceDuration: msg.voiceDuration }),
                ...(msg.voiceFormat && { voiceFormat: msg.voiceFormat })
            };
        });

        let transformedParticipants = chat.participants;
        if (shouldApplyAnonymity) {
            const { NinjaProfile } = await import('../../models/NinjaProfile');
            transformedParticipants = await Promise.all(chat.participants.map(async (participant: any) => {
                if (participant._id.toString() === userId) {
                    return participant;
                }
                
                const ninjaProfile = await NinjaProfile.findOne({
                    userId: participant._id,
                    isActive: true
                });
                
                return {
                    _id: participant._id,
                    name: ninjaProfile?.anonymousName || 'Mystery Match',
                    profilePictures: []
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

        console.log(`[generateAISuggestionsService] Generating AI suggestions for ${chat.mode} mode chat`);

        const currentUser = chat.participants.find((p: any) => p._id.toString() === userId);
        if (!currentUser) {
            throw new Error('User not authorized');
        }

        const targetUser = chat.participants.find((p: any) => p._id.toString() !== userId);
        if (!targetUser) {
            throw new Error('Target user not found');
        }

        const parsedCommand = parseSlashCommand(slashMessage);
        if (!parsedCommand.isValid) {
            throw new Error('Invalid slash command or unsupported emoji');
        }

        const recentMessages = chat.messages
            .slice(-10)
            .map(msg => ({
                sender: msg.senderId.toString() === userId ? 'user' as const : 'match' as const,
                message: msg.content,
                timestamp: msg.timestamp
            }));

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

        if (!chat.participants.some(p => p.toString() === userId)) {
            throw new Error('User not authorized');
        }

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
        console.log(`[getUserChatsService] Getting chats for user ${userId} in ${mode} mode`);

        const query: any = {
            participants: new mongoose.Types.ObjectId(userId),
            isActive: true,
            mode: mode
        };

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

            // Decrypt last message preview if it's encrypted
            if (lastMessage && typeof lastMessage.content === 'object' && (lastMessage.content as any)?.encryptedContent) {
                try {
                    lastMessage.content = MessageEncryptionService.decrypt(lastMessage.content as any);
                } catch (error) {
                    console.error(`Failed to decrypt last message preview:`, error);
                    lastMessage.content = '🔐 Encrypted message';
                }
            }

            let participantInfo = otherParticipant;
            let isRevealed = true;
            
            if ((chat.mode === 'ninja' && applyAnonymity) || (chat.mode === 'ninja' && otherParticipant)) {
                isRevealed = await canSeeFullProfileInNinja(userId, otherParticipant?._id.toString() || '');
                if (!isRevealed && applyAnonymity) {
                    const { NinjaProfile } = await import('../../models/NinjaProfile');
                    const ninjaProfile = await NinjaProfile.findOne({
                        userId: otherParticipant?._id,
                        isActive: true
                    });
                    participantInfo = {
                        _id: otherParticipant?._id,
                        name: ninjaProfile?.anonymousName || 'Mystery Match',
                        profilePictures: []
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

        if (!chat.participants.some(p => p.toString() === userId)) {
            throw new Error('User not authorized');
        }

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
            return await createChatRoomService(matchId);
        }

        return chat;
    } catch (error) {
        console.error('Error getting chat by match ID:', error);
        throw error;
    }
}

export async function getUserChatsByModeService(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam' = 'swipeSizzle'
) {
    try {
        console.log(`[getUserChatsByModeService] Fetching chats for user ${userId} in ${mode} mode`);

        const chats = await Chat.find({
            participants: new mongoose.Types.ObjectId(userId),
            mode: mode,
            isActive: true
        })
            .populate('participants', 'name profilePictures')
            .populate('matchId')
            .sort({ updatedAt: -1 });

        console.log(`[getUserChatsByModeService] Found ${chats.length} chats in ${mode} mode`);

        return await Promise.all(chats.map(async (chat) => {
            const otherParticipant = chat.participants.find(
                (p: any) => p._id.toString() !== userId
            );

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

            let otherUserInfo = otherParticipant;
            let isRevealed = true;
            if (mode === 'ninja' && otherParticipant) {
                isRevealed = await canSeeFullProfileInNinja(userId, otherParticipant._id.toString());
                if (!isRevealed) {
                    const { NinjaProfile } = await import('../../models/NinjaProfile');
                    const ninjaProfile = await NinjaProfile.findOne({
                        userId: otherParticipant._id,
                        isActive: true
                    });
                    otherUserInfo = {
                        _id: otherParticipant._id,
                        name: ninjaProfile?.anonymousName || 'Mystery Match',
                        profilePictures: []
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
                ...(mode === 'backdoor' && {
                    screenshotProtection: chat.screenshotProtection,
                    ghostMode: chat.ghostMode,
                    autoDeleteMessages: chat.autoDeleteMessages
                }),
                ...(mode === 'ninja' && {
                    anonymousChat: chat.anonymousChat,
                    revealedChat: chat.revealedChat,
                    chatAccepted: chat.chatAccepted,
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

export async function getAllUserChatsService(userId: string) {
    try {
        console.log(`[getAllUserChatsService] Fetching comprehensive chat breakdown for user ${userId}`);

        const allModes = ['swipeSizzle', 'ninja', 'backdoor', 'roam'];
        const chatsByMode: any = {};

        for (const mode of allModes) {
            console.log(`[getAllUserChatsService] Processing ${mode} mode chats...`);
            chatsByMode[mode] = await getUserChatsByModeService(userId, mode as any);
        }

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

        console.log(`[getAllUserChatsService] Chat breakdown complete`);

        return result;
    } catch (error) {
        console.error('Error getting all user chats:', error);
        throw error;
    }
}

export async function sendImageMessageService(
    chatId: string,
    senderId: string,
    imageFile: Express.Multer.File,
    caption: string = ''
) {
    try {
        console.log(`[sendImageMessageService] Starting image message upload`);

        const chat = await Chat.findById(chatId);
        if (!chat) {
            throw new Error('Chat not found');
        }

        if (!chat.participants.some(p => p.toString() === senderId)) {
            throw new Error('User not authorized to send messages in this chat');
        }

        if (!imageFile || !imageFile.buffer) {
            throw new Error('Invalid image file provided');
        }

        console.log(`[sendImageMessageService] Starting Cloudinary upload`);

        let uploadResult;
        try {
            uploadResult = await uploadImageToCloudinary(
                imageFile.buffer,
                imageFile.originalname,
                `chat-images/${chat.mode}`
            );
            console.log(`[sendImageMessageService] Cloudinary upload successful`);
        } catch (uploadError: any) {
            console.error(`[sendImageMessageService] Cloudinary upload failed:`, uploadError?.message);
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

        chat.messages.push(newMessage);
        chat.lastMessage = {
            content: caption || '📷 Photo',
            senderId: new mongoose.Types.ObjectId(senderId),
            timestamp: new Date()
        };

        await chat.save();

        const recipientId = chat.participants.find(p => p.toString() !== senderId)?.toString();
        if (recipientId) {
            try {
                const sender = await User.findById(senderId).select('name');
                await NotificationTriggerService.onNewMessage(
                    chat,
                    senderId,
                    recipientId,
                    '📷 Photo',
                    sender?.name || 'Someone'
                );
            } catch (notificationError: any) {
                console.error(`[sendImageMessageService] Notification failed:`, notificationError?.message);
            }
        }

        const populatedChat = await Chat.findById(chatId)
            .populate('messages.senderId', 'name profilePictures')
            .populate('participants', 'name profilePictures');

        const sentMessage = populatedChat?.messages[populatedChat.messages.length - 1];

        return {
            chat: populatedChat,
            message: sentMessage,
            imageUrl: uploadResult.url
        };
    } catch (error: any) {
        console.error(`[sendImageMessageService] Error:`, error?.message);
        throw error;
    }
}

export async function sendVoiceMessageService(
    chatId: string,
    senderId: string,
    voiceFile: Express.Multer.File
) {
    try {
        console.log(`[sendVoiceMessageService] Starting voice message upload`);

        const chat = await Chat.findById(chatId);
        if (!chat) {
            throw new Error('Chat not found');
        }

        if (!chat.participants.some(p => p.toString() === senderId)) {
            throw new Error('User not authorized to send messages in this chat');
        }

        if (!voiceFile || !voiceFile.buffer) {
            throw new Error('Invalid voice file provided');
        }

        console.log(`[sendVoiceMessageService] Starting Cloudinary upload`);

        let uploadResult;
        try {
            uploadResult = await uploadVoiceToCloudinary(
                voiceFile.buffer,
                voiceFile.originalname,
                `voice-messages/${chat.mode}`
            );
            console.log(`[sendVoiceMessageService] Cloudinary upload successful`);
        } catch (uploadError: any) {
            console.error(`[sendVoiceMessageService] Cloudinary upload failed:`, uploadError?.message);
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

        chat.messages.push(newMessage);
        chat.lastMessage = {
            content: '🎵 Voice message',
            senderId: new mongoose.Types.ObjectId(senderId),
            timestamp: new Date()
        };

        await chat.save();

        const recipientId = chat.participants.find(p => p.toString() !== senderId)?.toString();
        if (recipientId) {
            try {
                const sender = await User.findById(senderId).select('name');
                await NotificationTriggerService.onNewMessage(
                    chat,
                    senderId,
                    recipientId,
                    '🎵 Voice message',
                    sender?.name || 'Someone'
                );
            } catch (notificationError: any) {
                console.error(`[sendVoiceMessageService] Notification failed:`, notificationError?.message);
            }
        }

        const populatedChat = await Chat.findById(chatId)
            .populate('messages.senderId', 'name profilePictures')
            .populate('participants', 'name profilePictures');

        const sentMessage = populatedChat?.messages[populatedChat.messages.length - 1];

        return {
            chat: populatedChat,
            message: sentMessage,
            voiceUrl: uploadResult.url,
            duration: uploadResult.duration
        };
    } catch (error: any) {
        console.error(`[sendVoiceMessageService] Error:`, error?.message);
        throw error;
    }
}

export async function getNinjaChatsService(userId: string) {
    try {
        console.log(`[getNinjaChatsService] Getting ninja chats for user ${userId}`);
        
        return await getUserChatsService(userId, 'ninja', {
            acceptedOnly: true,
            applyAnonymity: true
        });
    } catch (error) {
        console.error('Error getting ninja chats:', error);
        throw error;
    }
}

export async function getNinjaChatHistoryService(
    userId: string, 
    chatId: string, 
    page = 1, 
    limit = 50
) {
    try {
        console.log(`[getNinjaChatHistoryService] Getting ninja chat history for chat ${chatId}`);
        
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

export async function canSeeFullProfileInNinjaService(userAId: string, userBId: string): Promise<boolean> {
    return await canSeeFullProfileInNinja(userAId, userBId);
}
