import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:matchgpt/features/profile/view/profile_preview_screen.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:flutter_sound/flutter_sound.dart';
import 'package:path_provider/path_provider.dart';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/core/services/chat/chat_api_service.dart';
import 'package:matchgpt/shared/widgets/chat/ai_suggestion_widget.dart';
import 'package:matchgpt/shared/widgets/chat/media_message_widgets.dart';
import 'package:matchgpt/shared/widgets/camera/enhanced_image_picker.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/shared/widgets/common/safe_network_image.dart';
import 'package:matchgpt/shared/widgets/common/encryption_indicator.dart';
import 'package:flutter/material.dart';

class ChatScreen extends StatefulWidget {
  final ChatModel chat;
  final UserModel otherUser;

  const ChatScreen({super.key, required this.chat, required this.otherUser});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> with WidgetsBindingObserver {
  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final ChatApiService _chatService = ChatApiService();

  List<MessageModel> _messages = [];
  bool _isLoading = true;
  bool _isSending = false;
  String? _currentUserId;
  // Active chat id (may change after reveal)
  late String _activeChatId;
  // Ninja mode states
  bool _isNinjaChat = false;
  bool _profileRevealed = false;

  // AI suggestion states
  List<String> _aiSuggestions = [];
  String _aiMood = '';
  bool _isLoadingSuggestions = false;
  List<AIEmojiModel> _supportedEmojis = [];

  // Message polling timer
  Timer? _messagePollingTimer;
  bool _isAppInForeground = true;

  // Media messaging states
  final FlutterSoundRecorder _audioRecorder = FlutterSoundRecorder();
  bool _isRecording = false;
  bool _isSendingMedia = false;
  String? _recordingPath;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _activeChatId = widget.chat.id;
    // Immediately mark ninja chat if ChatModel indicates secret chat or anonymous participant
    final bool looksAnonymousParticipant =
        widget.chat.anonymousParticipant != null;
    final bool otherUserLooksAnon =
        widget.otherUser.id.contains('_anon') ||
        widget.otherUser.name.toLowerCase().contains('anonymous');
    if (widget.chat.isSecretChat ||
        looksAnonymousParticipant ||
        otherUserLooksAnon) {
      _isNinjaChat = true;
    }
    _initializeChat();
    _loadSupportedEmojis();
    _startMessagePolling();
    _initializeAudioRecorder();

    // Debug: Print chat details
    if (kDebugMode) {
      print('🐛 DEBUG: Chat Screen initialized');
      print('🔍 Chat ID: ${widget.chat.id}');
      print('🔍 Match ID: ${widget.chat.matchId}');
      print('🔍 Other User: ${widget.otherUser.name} (${widget.otherUser.id})');
    }
  }

  Future<void> _initializeAudioRecorder() async {
    await _audioRecorder.openRecorder();
  }

  void _startMessagePolling() {
    _messagePollingTimer = Timer.periodic(const Duration(seconds: 10), (timer) {
      if (mounted && _isAppInForeground) {
        _loadMessages();
      } else if (!mounted) {
        timer.cancel();
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    _isAppInForeground = state == AppLifecycleState.resumed;

    if (_isAppInForeground && mounted) {
      _loadMessages();
    }
  }

  Future<void> _initializeChat() async {
    _currentUserId = await TokenManager().getUserId();
    // If this ChatModel was created from a secret chat listing, treat it as a ninja chat
    if (widget.chat.isSecretChat) {
      _isNinjaChat = true;
    }
    // Check ninja chat state FIRST - before loading messages
    await _checkNinjaState();
    // Now load messages with correct API endpoint
    await _loadMessages();
    await _markMessagesAsSeen();
  }

  Future<void> _checkNinjaState() async {
    try {
      // Check if this is a ninja mode chat
      if (widget.chat.mode != 'ninja') return;

      // Check profile reveal status for ninja chats
      final response = await _chatService.canSeeFullProfile(
        widget.otherUser.id,
      );

      if (kDebugMode) {
        print('🥷 Profile visibility check response: $response');
      }

      if (mounted && response['canSee'] != null) {
        setState(() {
          _isNinjaChat = true;
          _profileRevealed = response['canSee'] == true;
        });

        if (kDebugMode) {
          print('✅ Ninja chat detected: ProfileRevealed=$_profileRevealed');
        }
      }
    } catch (e) {
      // Not a ninja chat or failed to fetch; do nothing to avoid affecting existing flows
      if (kDebugMode) {
        print('⚠️ Ninja state check failed or not a ninja chat: $e');
      }
    }
  }

  Future<void> _loadSupportedEmojis() async {
    try {
      final response = await _chatService.getSupportedAIEmojis();

      if (mounted) {
        setState(() {
          if (response['emojis'] != null) {
            _supportedEmojis =
                (response['emojis'] as List)
                    .map((emoji) => AIEmojiModel.fromJson(emoji))
                    .toList();
          } else {
            _supportedEmojis = _getDefaultEmojis();
          }
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _supportedEmojis = _getDefaultEmojis();
        });
      }
    }
  }

  List<AIEmojiModel> _getDefaultEmojis() {
    return [
      AIEmojiModel(
        emoji: '😉',
        mood: 'Flirty',
        tone: 'playful and charming',
        example: 'That smile of yours is absolutely captivating 😉',
      ),
      AIEmojiModel(
        emoji: '😏',
        mood: 'Playful',
        tone: 'teasing and confident',
        example: 'I bet you say that to all the matches 😏',
      ),
      AIEmojiModel(
        emoji: '😎',
        mood: 'Confident',
        tone: 'cool and casual',
        example: 'Just living my best life, you know 😎',
      ),
      AIEmojiModel(
        emoji: '😈',
        mood: 'Naughty',
        tone: 'bold and suggestive',
        example: 'I have some wicked ideas for our date 😈',
      ),
      AIEmojiModel(
        emoji: '😁',
        mood: 'Friendly',
        tone: 'warm and approachable',
        example: 'Your energy is absolutely contagious! 😁',
      ),
      AIEmojiModel(
        emoji: '😌',
        mood: 'Smooth',
        tone: 'suave and relaxed',
        example: 'Taking it easy and enjoying the moment 😌',
      ),
      AIEmojiModel(
        emoji: '💫',
        mood: 'Romantic',
        tone: 'sweet and dreamy',
        example: 'You make my heart skip like stars in the night 💫',
      ),
      AIEmojiModel(
        emoji: '🙃',
        mood: 'Sarcastic',
        tone: 'witty and clever',
        example: 'Oh sure, because normal conversations are overrated 🙃',
      ),
      AIEmojiModel(
        emoji: '🚀',
        mood: 'Adventurous',
        tone: 'exciting and bold',
        example: 'Ready to blast off on an epic adventure together? 🚀',
      ),
      AIEmojiModel(
        emoji: '💘',
        mood: 'Cheesy',
        tone: 'cute and over-the-top',
        example:
            'You must be a magician because you made my heart disappear 💘',
      ),
      AIEmojiModel(
        emoji: '🤔',
        mood: 'Curious',
        tone: 'thoughtful and intriguing',
        example: 'I wonder what secrets hide behind that beautiful smile 🤔',
      ),
      AIEmojiModel(
        emoji: '🤫',
        mood: 'Mysterious',
        tone: 'secretive and alluring',
        example: 'I know something that would make you smile 🤫',
      ),
      AIEmojiModel(
        emoji: '🫶',
        mood: 'Cute',
        tone: 'adorable and sweet',
        example: 'You bring out the best kind of butterflies 🫶',
      ),
      AIEmojiModel(
        emoji: '😊',
        mood: 'Complimentary',
        tone: 'genuine and appreciative',
        example: 'Your positive vibes are absolutely wonderful 😊',
      ),
    ];
  }

  Future<void> _loadMessages() async {
    try {
      if (kDebugMode) {
        print('🔄 Loading messages for chat: $_activeChatId');
        print(
          '🔍 Chat details - MatchId: ${widget.chat.matchId}, IsNinja: $_isNinjaChat, Revealed: $_profileRevealed',
        );
      }

      Map<String, dynamic> response;

      // Use unified chat system - all chats use the same endpoint
      if (kDebugMode) {
        print(
          '💬 Loading chat messages via /api/chats/$_activeChatId/messages',
        );
      }
      response = await _chatService.getChatHistory(_activeChatId);

      if (kDebugMode) {
        print('📥 Received response: ${response.toString()}');
      }

      if (mounted) {
        setState(() {
          if (response['messages'] != null) {
            final messagesList = response['messages'] as List;
            if (kDebugMode) {
              print('📋 Processing ${messagesList.length} messages');
            }

            _messages =
                messagesList.map((msg) {
                  if (kDebugMode) {
                    print('🔍 Processing message: $msg');
                    // Check for anonymous messages
                    if (msg['sender'] == null || msg['isAnonymous'] == true) {
                      print('👤 Found anonymous message: "${msg['content']}"');
                    }
                  }
                  return MessageModel.fromJson(msg);
                }).toList();

            _messages.sort((a, b) => a.timestamp.compareTo(b.timestamp));
            if (kDebugMode) {
              print('✅ Loaded ${_messages.length} messages successfully');
              // Count anonymous messages
              final anonymousCount =
                  _messages.where((m) => m.sender?.id == null).length;
              print('👻 Anonymous messages found: $anonymousCount');
            }
          } else {
            if (kDebugMode) {
              print('⚠️ No messages in response');
            }
          }
          _isLoading = false;
        });

        _scrollToBottom();
      }
    } catch (e) {
      if (kDebugMode) {
        print('❌ Error loading messages: $e');
      }
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
        _showSnackBar(
          'Failed to load messages: ${e.toString()}',
          isError: true,
        );
      }
    }
  }

  Future<void> _sendMessage() async {
    final content = _messageController.text.trim();
    if (content.isEmpty || _isSending) return;

    setState(() {
      _isSending = true;
      _aiSuggestions.clear();
    });

    try {
      // Check if chat is accepted for ninja mode
      if (_isNinjaChat && !widget.chat.chatAccepted) {
        // This is a first message in ninja mode - use first message endpoint
        final res = await _chatService.sendFirstMessage(
          widget.otherUser.id,
          content,
        );
        if (res['success'] == true) {
          _messageController.clear();
          await _loadMessages();
          _showSnackBar('First message sent! Waiting for acceptance...');
        } else {
          _showSnackBar(
            'Failed to send first message: ${res['message'] ?? 'Unknown error'}',
            isError: true,
          );
        }
      } else {
        // Regular message sending
        await _chatService.sendMessage(_activeChatId, content);
        _messageController.clear();
        await _loadMessages();
      }
    } catch (e) {
      _showSnackBar('Failed to send message: ${e.toString()}', isError: true);
    } finally {
      if (mounted) {
        setState(() {
          _isSending = false;
        });
      }
    }
  }

  /// Show dialog to request profile reveal
  Future<void> _showProfileRevealDialog() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder:
          (context) => AlertDialog(
            backgroundColor: const Color(0xFF1a1a2e),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
            ),
            title: const Text(
              'Request Profile Reveal',
              style: TextStyle(color: Color(0xFF00ffff)),
            ),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  margin: const EdgeInsets.only(bottom: 16),
                  decoration: BoxDecoration(
                    color: // ignore: deprecated_member_use
Colors.purple.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: // ignore: deprecated_member_use
Colors.purple.withOpacity(0.3),
                      width: 1,
                    ),
                  ),
                  child: const Row(
                    children: [
                      Icon(Icons.visibility, color: Colors.purple, size: 20),
                      SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Request to see each other\'s full profiles and real identities. Both users will be notified.',
                          style: TextStyle(
                            color: Colors.purple,
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const Text(
                  'This will send a reveal request to the other person. If they accept, you\'ll both see real profiles and names.',
                  style: TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
                ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(false),
                child: const Text(
                  'Cancel',
                  style: TextStyle(color: Color(0xFF9CABBA)),
                ),
              ),
              ElevatedButton(
                onPressed: () => Navigator.of(context).pop(true),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF00ffff),
                ),
                child: const Text(
                  'Request Reveal',
                  style: TextStyle(color: Color(0xFF111418)),
                ),
              ),
            ],
          ),
    );

    if (confirm == true) {
      await _requestProfileReveal();
    }
  }

  Future<void> _requestProfileReveal() async {
    if (_isSending) return;
    setState(() {
      _isSending = true;
    });

    try {
      final res = await _chatService.requestProfileReveal(widget.otherUser.id);

      if (res['success'] == true) {
        await _loadMessages();
        _showSnackBar('Profile reveal requested! Waiting for response...');
      } else {
        _showSnackBar(
          'Failed to request profile reveal: ${res['message'] ?? 'Unknown error'}',
          isError: true,
        );
      }
    } catch (e) {
      _showSnackBar(
        'Error requesting profile reveal: ${e.toString()}',
        isError: true,
      );
    } finally {
      if (mounted) {
        setState(() {
          _isSending = false;
        });
      }
    }
  }

  Future<void> _getAISuggestions(String slashMessage) async {
    if (!slashMessage.startsWith('/')) return;

    setState(() {
      _isLoadingSuggestions = true;
    });

    try {
      final response = await _chatService.getAISuggestions(
        _activeChatId,
        slashMessage,
      );

      if (mounted && response['suggestions'] != null) {
        setState(() {
          _aiSuggestions = List<String>.from(response['suggestions']);
          _aiMood = response['mood'] ?? '';
          _isLoadingSuggestions = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoadingSuggestions = false;
        });
        _showSnackBar('Failed to get AI suggestions', isError: true);
      }
    }
  }

  void _handleMessageInput(String value) {
    if (value.startsWith('/') && value.length > 1) {
      final parts = value.split(' ');
      if (parts.isNotEmpty && parts[0].length > 1) {
        _getAISuggestions(value);
      }
    } else {
      if (_aiSuggestions.isNotEmpty) {
        setState(() {
          _aiSuggestions.clear();
        });
      }
    }
  }

  void _showEmojiSelector() {
    if (_supportedEmojis.isEmpty) {
      _loadSupportedEmojis();
    }

    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder:
          (context) => Container(
            height: MediaQuery.of(context).size.height * 0.7,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF1a1a2e).withOpacity(0.95),
                  const Color(0xFF111418).withOpacity(0.95),
                ],
              ),
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(24),
                topRight: Radius.circular(24),
              ),
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
            ),
            child:
                _supportedEmojis.isEmpty
                    ? _buildEmojiLoadingState()
                    : AIEmojiSelector(
                      emojis: _supportedEmojis,
                      onEmojiSelected: (emoji) {
                        _messageController.text = '/$emoji ';
                        _messageController
                            .selection = TextSelection.fromPosition(
                          TextPosition(offset: _messageController.text.length),
                        );
                        _getAISuggestions(_messageController.text);
                      },
                    ),
          ),
    );
  }

  Widget _buildEmojiLoadingState() {
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [
                const Color(0xFF00ffff).withOpacity(0.2),
                const Color(0xFF00ffff).withOpacity(0.1),
              ],
            ),
            borderRadius: BorderRadius.circular(20),
          ),
          child: const CircularProgressIndicator(
            valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
          ),
        ),
        const SizedBox(height: 20),
        const Text(
          'Loading AI Mood Emojis...',
          style: TextStyle(
            color: Color(0xFF00ffff),
            fontSize: 18,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        const Text(
          'Choose from 14 different moods to enhance your messages',
          style: TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Future<void> _markMessagesAsSeen() async {
    try {
      await _chatService.markMessagesAsSeen(_activeChatId);
    } catch (e) {
      // Silently fail - not critical
    }
  }

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      );
    }
  }

  void _showSnackBar(String message, {bool isError = false}) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Container(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color:
                        isError
                            ? // ignore: deprecated_member_use
Colors.red.withOpacity(0.2)
                            : const Color(0xFF00ffff).withOpacity(0.2),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Icon(
                    isError ? Icons.error : Icons.info,
                    color: isError ? Colors.red : const Color(0xFF00ffff),
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    message,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
          backgroundColor: const Color(0xFF1a1a2e),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color:
                  isError
                      ? // ignore: deprecated_member_use
Colors.red.withOpacity(0.3)
                      : const Color(0xFF00ffff).withOpacity(0.3),
              width: 1,
            ),
          ),
          margin: const EdgeInsets.all(16),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      extendBodyBehindAppBar: true,
      appBar: _buildModernAppBar(),
      body: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              const Color(0xFF111418),
              const Color(0xFF1a1a2e),
              const Color(0xFF111418),
            ],
            stops: const [0.0, 0.5, 1.0],
          ),
        ),
        child: SafeArea(
          child: Column(
            children: [
              // Encryption status banner
              EncryptionStatusBanner(
                level: _isNinjaChat ? EncryptionLevel.endToEnd : EncryptionLevel.standard,
                isNinjaMode: _isNinjaChat,
                onTap: _showEncryptionInfo,
              ),
              
              Expanded(child: _buildModernMessagesList()),
              if (_aiSuggestions.isNotEmpty) _buildModernAISuggestionsSection(),
              _buildModernMessageInput(),
            ],
          ),
        ),
      ),
    );
  }

  PreferredSizeWidget _buildModernAppBar() {
    return AppBar(
      backgroundColor: Colors.transparent,
      elevation: 0,
      leading: IconButton(
        icon: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                const Color(0xFF00ffff).withOpacity(0.2),
                const Color(0xFF00ffff).withOpacity(0.1),
              ],
            ),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: const Color(0xFF00ffff).withOpacity(0.3),
              width: 1,
            ),
          ),
          child: const Icon(
            Icons.arrow_back,
            color: Color(0xFF00ffff),
            size: 20,
          ),
        ),
        onPressed: () => Navigator.pop(context),
      ),
      title: GestureDetector(
        onTap: _viewUserProfile,
        child: Row(
          children: [
            Container(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color:
                      widget.otherUser.isOnline
                          ? const Color(0xFF00ffff)
                          : const Color(0xFF9CABBA).withOpacity(0.3),
                  width: 2,
                ),
                boxShadow: [
                  if (widget.otherUser.isOnline)
                    BoxShadow(
                      color: const Color(0xFF00ffff).withOpacity(0.3),
                      blurRadius: 8,
                      spreadRadius: 1,
                    ),
                ],
              ),
              child: CircleAvatar(
                radius: 20,
                backgroundColor: const Color(0xFF1a1a2e),
                child: widget.otherUser.profilePictures.isNotEmpty
                    ? ClipOval(
                        child: SafeNetworkImage(
                          imageUrl: widget.otherUser.profilePictures.first,
                          width: 80,
                          height: 80,
                          fit: BoxFit.cover,
                        ),
                      )
                    : const Icon(
                        Icons.person,
                        color: Color(0xFF00ffff),
                        size: 20,
                      ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.otherUser.name,
                    style: const TextStyle(
                      color: Color(0xFF00ffff),
                      fontSize: 18,
                      fontWeight: FontWeight.w600,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                  Text(
                    widget.otherUser.isOnline ? 'Online' : 'Offline',
                    style: TextStyle(
                      color:
                          widget.otherUser.isOnline
                              ? const Color(0xFF00ffff).withOpacity(0.8)
                              : const Color(0xFF9CABBA),
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [
        // Encryption indicator
        Container(
          margin: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
          child: EncryptionIndicator(
            level: _isNinjaChat ? EncryptionLevel.endToEnd : EncryptionLevel.standard,
            isNinjaMode: _isNinjaChat,
            showLabel: false,
            size: 18,
          ),
        ),
        
        // Profile reveal button for unrevealed ninja chats
        if (_isNinjaChat && !_profileRevealed)
          IconButton(
            icon: Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    const Color(0xFF00ffff).withOpacity(0.2),
                    const Color(0xFF00ffff).withOpacity(0.1),
                  ],
                ),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: const Color(0xFF00ffff).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Icon(
                Icons.visibility,
                color: Color(0xFF00ffff),
                size: 20,
              ),
            ),
            onPressed: _showProfileRevealDialog,
            tooltip: 'Request Profile Reveal',
          ),
        IconButton(
          icon: Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF00ffff).withOpacity(0.2),
                  const Color(0xFF00ffff).withOpacity(0.1),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: const Icon(
              Icons.more_vert,
              color: Color(0xFF00ffff),
              size: 20,
            ),
          ),
          onPressed: _showChatOptions,
        ),
        const SizedBox(width: 8),
      ],
    );
  }

  Widget _buildModernMessagesList() {
    if (_isLoading) {
      return const Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
        ),
      );
    }

    // Show pending state for ninja chats that haven't been accepted
    if (_isNinjaChat && !widget.chat.chatAccepted) {
      return _buildChatPendingState();
    }

    if (_messages.isEmpty) {
      return _buildModernEmptyState();
    }

    return ListView.builder(
      controller: _scrollController,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      itemCount: _messages.length,
      itemBuilder: (context, index) {
        final message = _messages[index];
        final isMyMessage = message.sender?.id == _currentUserId;
        final showAvatar =
            index == _messages.length - 1 ||
            _messages[index + 1].sender?.id != message.sender?.id;

        return _buildModernMessageBubble(message, isMyMessage, showAvatar);
      },
    );
  }

  Widget _buildModernEmptyState() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(32),
        margin: const EdgeInsets.symmetric(horizontal: 24),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF1a1a2e).withOpacity(0.3),
              const Color(0xFF111418).withOpacity(0.3),
            ],
          ),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF00ffff).withOpacity(0.2),
                    const Color(0xFF00ffff).withOpacity(0.1),
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Icon(
                Icons.chat_bubble_outline,
                size: 60,
                color: Color(0xFF00ffff),
              ),
            ),
            const SizedBox(height: 24),
            Text(
              'Start the conversation with ${widget.otherUser.name}!',
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w600,
                color: Color(0xFF00ffff),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            const Text(
              'Send a message to break the ice.\nTry using AI mood emojis for better responses!',
              style: TextStyle(
                fontSize: 16,
                color: Color(0xFF9CABBA),
                height: 1.4,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildChatPendingState() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(32),
        margin: const EdgeInsets.symmetric(horizontal: 24),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              // ignore: deprecated_member_use
Colors.orange.withOpacity(0.1),
              // ignore: deprecated_member_use
Colors.orange.withOpacity(0.05),
            ],
          ),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.3), width: 1),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    // ignore: deprecated_member_use
Colors.orange.withOpacity(0.2),
                    // ignore: deprecated_member_use
Colors.orange.withOpacity(0.1),
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const Icon(
                Icons.hourglass_empty,
                size: 60,
                color: Colors.orange,
              ),
            ),
            const SizedBox(height: 24),
            const Text(
              'Chat Request Pending',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w600,
                color: Colors.orange,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              'Your first message has been sent to ${widget.otherUser.name}.\nWaiting for them to accept the chat...',
              style: const TextStyle(
                fontSize: 16,
                color: Color(0xFF9CABBA),
                height: 1.4,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.1),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.info_outline, color: Colors.orange, size: 16),
                  SizedBox(width: 8),
                  Text(
                    'Chat requests expire after 24 hours',
                    style: TextStyle(
                      color: Colors.orange,
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModernMessageBubble(
    MessageModel message,
    bool isMyMessage,
    bool showAvatar,
  ) {
    // Check if this is an anonymous ninja message
    final isAnonymousMessage =
        _isNinjaChat && !_profileRevealed && message.sender?.id == null;

    return Container(
      margin: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment:
            isMyMessage ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!isMyMessage && showAvatar)
            Container(
              margin: const EdgeInsets.only(right: 8),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color:
                      isAnonymousMessage
                          ? // ignore: deprecated_member_use
Colors.purple.withOpacity(
                            0.5,
                          ) // Different color for anonymous
                          : const Color(0xFF00ffff).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: CircleAvatar(
                radius: 16,
                backgroundColor:
                    isAnonymousMessage
                        ? // ignore: deprecated_member_use
Colors.purple.withOpacity(
                          0.2,
                        ) // Different background for anonymous
                        : const Color(0xFF1a1a2e),
                backgroundImage:
                    !isAnonymousMessage &&
                            message.sender?.profilePictures.isNotEmpty == true
                        ? NetworkImage(message.sender!.profilePictures.first)
                        : null,
                child:
                    isAnonymousMessage
                        ? const Icon(
                          Icons.help_outline, // Anonymous icon
                          color: Colors.purple,
                          size: 16,
                        )
                        : (message.sender?.profilePictures.isEmpty != false
                            ? const Icon(
                              Icons.person,
                              color: Color(0xFF00ffff),
                              size: 16,
                            )
                            : null),
              ),
            )
          else if (!isMyMessage)
            const SizedBox(width: 40),

          Flexible(
            child: Container(
              margin: EdgeInsets.only(
                left: isMyMessage ? 60 : 0,
                right: isMyMessage ? 0 : 60,
              ),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors:
                      isMyMessage
                          ? [
                            const Color(0xFF00ffff),
                            const Color(0xFF00ffff).withOpacity(0.8),
                          ]
                          : isAnonymousMessage
                          ? [
                            // ignore: deprecated_member_use
Colors.purple.withOpacity(
                              0.3,
                            ), // Special gradient for anonymous
                            // ignore: deprecated_member_use
Colors.purple.withOpacity(0.2),
                          ]
                          : [
                            const Color(0xFF1a1a2e).withOpacity(0.8),
                            const Color(0xFF111418).withOpacity(0.8),
                          ],
                ),
                borderRadius: BorderRadius.only(
                  topLeft: const Radius.circular(16),
                  topRight: const Radius.circular(16),
                  bottomLeft: Radius.circular(isMyMessage ? 16 : 4),
                  bottomRight: Radius.circular(isMyMessage ? 4 : 16),
                ),
                border: Border.all(
                  color:
                      isMyMessage
                          ? Colors.transparent
                          : isAnonymousMessage
                          ? // ignore: deprecated_member_use
Colors.purple.withOpacity(
                            0.4,
                          ) // Special border for anonymous
                          : const Color(0xFF00ffff).withOpacity(0.2),
                  width: 1,
                ),
                boxShadow: [
                  BoxShadow(
                    color:
                        isMyMessage
                            ? const Color(0xFF00ffff).withOpacity(0.2)
                            : isAnonymousMessage
                            ? // ignore: deprecated_member_use
Colors.purple.withOpacity(
                              0.2,
                            ) // Special shadow for anonymous
                            : const Color(0xFF000000).withOpacity(0.1),
                    blurRadius: 8,
                    spreadRadius: 0,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Padding(
                padding: EdgeInsets.symmetric(
                  horizontal: message.messageType == 'image' ? 0 : 16,
                  vertical: message.messageType == 'image' ? 0 : 12,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Unified message rendering based on type
                    _buildMessageContent(message, isMyMessage),

                    // Time and status - only show for non-media or if message has text content
                    if (_shouldShowTimestamp(message))
                      Padding(
                        padding: EdgeInsets.only(
                          top:
                              message.messageType == 'image' ||
                                      message.messageType == 'voice'
                                  ? 8
                                  : 4,
                          left: message.messageType == 'image' ? 16 : 0,
                          right: message.messageType == 'image' ? 16 : 0,
                          bottom: message.messageType == 'image' ? 12 : 0,
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              _formatModernMessageTime(message.timestamp),
                              style: TextStyle(
                                color:
                                    isMyMessage
                                        ? const Color(
                                          0xFF111418,
                                        ).withOpacity(0.7)
                                        : const Color(0xFF9CABBA),
                                fontSize: 12,
                              ),
                            ),
                            if (isMyMessage) ...[
                              const SizedBox(width: 4),
                              Icon(
                                message.status == 'seen'
                                    ? Icons.done_all
                                    : Icons.done,
                                size: 14,
                                color:
                                    message.status == 'seen'
                                        ? const Color(0xFF111418)
                                        : const Color(
                                          0xFF111418,
                                        ).withOpacity(0.7),
                              ),
                            ],
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Build message content based on message type
  Widget _buildMessageContent(MessageModel message, bool isMyMessage) {
    if (kDebugMode) {
      print(
        '🎨 Rendering message: ID=${message.id}, Type=${message.messageType}, MediaUrl=${message.mediaUrl}, Content="${message.content}"',
      );
    }

    switch (message.messageType.toLowerCase()) {
      case 'image':
        if (message.mediaUrl != null && message.mediaUrl!.isNotEmpty) {
          if (kDebugMode) {
            print('🖼️ Rendering ImageMessageWidget for: ${message.mediaUrl}');
          }
          return ImageMessageWidget(message: message, isMyMessage: isMyMessage);
        } else {
          if (kDebugMode) {
            print(
              '⚠️ Image message missing mediaUrl, falling back to text: ${message.id}',
            );
          }
          return _buildTextMessage(message, isMyMessage);
        }
      case 'voice':
        if (message.mediaUrl != null && message.mediaUrl!.isNotEmpty) {
          if (kDebugMode) {
            print('🎤 Rendering VoiceMessageWidget for: ${message.mediaUrl}');
          }
          return VoiceMessageWidget(message: message, isMyMessage: isMyMessage);
        } else {
          if (kDebugMode) {
            print(
              '⚠️ Voice message missing mediaUrl, falling back to text: ${message.id}',
            );
          }
          return _buildTextMessage(message, isMyMessage);
        }
      case 'text':
      case 'emoji':
      default:
        if (kDebugMode) {
          print('📝 Rendering text message: "${message.content}"');
        }
        return _buildTextMessage(message, isMyMessage);
    }
  }

  /// Build text message widget
  Widget _buildTextMessage(MessageModel message, bool isMyMessage) {
    final isAnonymousMessage =
        _isNinjaChat && !_profileRevealed && message.sender?.id == null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Anonymous message indicator
        if (isAnonymousMessage && !isMyMessage)
          Container(
            margin: const EdgeInsets.only(bottom: 4),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: // ignore: deprecated_member_use
Colors.purple.withOpacity(0.3),
              borderRadius: BorderRadius.circular(8),
            ),
            child: const Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.help_outline, size: 12, color: Colors.purple),
                SizedBox(width: 4),
                Text(
                  'Anonymous',
                  style: TextStyle(
                    color: Colors.purple,
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        // Message content
        Text(
          message.content,
          style: TextStyle(
            color:
                isMyMessage ? const Color(0xFF111418) : const Color(0xFFFFFFFF),
            fontSize: 16,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }

  /// Check if timestamp should be shown for this message
  bool _shouldShowTimestamp(MessageModel message) {
    // Show timestamp for text messages always
    if (message.messageType == 'text' || message.messageType == 'emoji') {
      return true;
    }

    // For image messages, show timestamp if there's a caption
    if (message.messageType == 'image') {
      return message.content.isNotEmpty && message.content != 'Image message';
    }

    // For voice messages, show timestamp if there's text content
    if (message.messageType == 'voice') {
      return message.content.isNotEmpty && message.content != 'Voice message';
    }

    return false;
  }

  String _formatModernMessageTime(DateTime timestamp) {
    final now = DateTime.now();
    final difference = now.difference(timestamp);

    if (difference.inDays > 0) {
      return '${difference.inDays}d ago';
    } else if (difference.inHours > 0) {
      return '${difference.inHours}h ago';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes}m ago';
    } else {
      return 'Just now';
    }
  }

  Widget _buildModernAISuggestionsSection() {
    if (_aiSuggestions.isEmpty && !_isLoadingSuggestions) {
      return const SizedBox.shrink();
    }

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.3),
            const Color(0xFF111418).withOpacity(0.3),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFF00ffff).withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFF00ffff).withOpacity(0.2),
                      const Color(0xFF00ffff).withOpacity(0.1),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Icon(
                  Icons.psychology,
                  size: 16,
                  color: Color(0xFF00ffff),
                ),
              ),
              const SizedBox(width: 8),
              Text(
                'AI Wingman Suggestions $_aiMood',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF00ffff),
                ),
              ),
              const Spacer(),
              if (!_isLoadingSuggestions)
                IconButton(
                  icon: const Icon(
                    Icons.close,
                    size: 16,
                    color: Color(0xFF9CABBA),
                  ),
                  onPressed: () {
                    setState(() {
                      _aiSuggestions.clear();
                    });
                  },
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (_isLoadingSuggestions)
            const Center(
              child: CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
              ),
            )
          else
            SizedBox(
              height: 60,
              child: ListView.builder(
                scrollDirection: Axis.horizontal,
                itemCount: _aiSuggestions.length,
                itemBuilder: (context, index) {
                  final suggestion = _aiSuggestions[index];
                  return Container(
                    margin: const EdgeInsets.only(right: 8),
                    child: InkWell(
                      onTap: () {
                        _messageController.text = suggestion;
                        setState(() {
                          _aiSuggestions.clear();
                        });
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 8,
                        ),
                        constraints: const BoxConstraints(maxWidth: 250),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [
                              const Color(0xFF00ffff).withOpacity(0.1),
                              const Color(0xFF00ffff).withOpacity(0.05),
                            ],
                          ),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: const Color(0xFF00ffff).withOpacity(0.3),
                            width: 1,
                          ),
                        ),
                        child: Text(
                          suggestion,
                          style: const TextStyle(
                            color: Color(0xFF00ffff),
                            fontSize: 14,
                            fontWeight: FontWeight.w500,
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildModernMessageInput() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.9),
            const Color(0xFF111418).withOpacity(0.9),
          ],
        ),
        border: Border(
          top: BorderSide(
            color: const Color(0xFF00ffff).withOpacity(0.2),
            width: 1,
          ),
        ),
      ),
      child: SafeArea(
        child: Column(
          children: [
            // Media attachments preview (if any)
            if (_isSendingMedia)
              Container(
                padding: const EdgeInsets.all(12),
                margin: const EdgeInsets.only(bottom: 8),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFF1a1a2e).withOpacity(0.5),
                      const Color(0xFF111418).withOpacity(0.5),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: Row(
                  children: [
                    const CircularProgressIndicator(
                      valueColor: AlwaysStoppedAnimation<Color>(
                        Color(0xFF00ffff),
                      ),
                      strokeWidth: 2,
                    ),
                    const SizedBox(width: 12),
                    Text(
                      'Sending media...',
                      style: TextStyle(
                        color: const Color(0xFF00ffff),
                        fontSize: 14,
                      ),
                    ),
                  ],
                ),
              ),

            // Voice recording indicator
            if (_isRecording)
              Container(
                padding: const EdgeInsets.all(12),
                margin: const EdgeInsets.only(bottom: 8),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      // ignore: deprecated_member_use
Colors.red.withOpacity(0.2),
                      // ignore: deprecated_member_use
Colors.red.withOpacity(0.1),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: Colors.red,
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                    const SizedBox(width: 12),
                    const Text(
                      'Recording voice message... Tap to stop',
                      style: TextStyle(
                        color: Colors.red,
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    const Spacer(),
                    GestureDetector(
                      onTap: _stopRecording,
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        decoration: BoxDecoration(
                          color: Colors.red,
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: const Icon(
                          Icons.stop,
                          color: Colors.white,
                          size: 16,
                        ),
                      ),
                    ),
                  ],
                ),
              ),

            // Main input row
            Row(
              children: [
                // Media buttons
                if (!_isRecording) ...[
                  // Image button
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          const Color(0xFF00ffff).withOpacity(0.2),
                          const Color(0xFF00ffff).withOpacity(0.1),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: const Color(0xFF00ffff).withOpacity(0.3),
                        width: 1,
                      ),
                    ),
                    child: IconButton(
                      icon: const Icon(
                        Icons.image,
                        color: Color(0xFF00ffff),
                        size: 20,
                      ),
                      onPressed: _isSendingMedia ? null : _showImagePicker,
                      tooltip: 'Send Image',
                    ),
                  ),
                  const SizedBox(width: 8),

                  // Voice button
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          const Color(0xFF00ffff).withOpacity(0.2),
                          const Color(0xFF00ffff).withOpacity(0.1),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: const Color(0xFF00ffff).withOpacity(0.3),
                        width: 1,
                      ),
                    ),
                    child: IconButton(
                      icon: const Icon(
                        Icons.mic,
                        color: Color(0xFF00ffff),
                        size: 20,
                      ),
                      onPressed: _isSendingMedia ? null : _startRecording,
                      tooltip: 'Record Voice Message',
                    ),
                  ),
                  const SizedBox(width: 8),
                ],

                // AI Emoji Button
                if (!_isRecording)
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          const Color(0xFF00ffff).withOpacity(0.2),
                          const Color(0xFF00ffff).withOpacity(0.1),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: const Color(0xFF00ffff).withOpacity(0.3),
                        width: 1,
                      ),
                    ),
                    child: IconButton(
                      icon: const Icon(
                        Icons.psychology,
                        color: Color(0xFF00ffff),
                        size: 20,
                      ),
                      onPressed: _showEmojiSelector,
                      tooltip: 'AI Mood Emojis',
                    ),
                  ),

                if (!_isRecording) const SizedBox(width: 12),

                // Message Input Field
                Expanded(
                  child: Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [
                          const Color(0xFF1a1a2e).withOpacity(0.5),
                          const Color(0xFF111418).withOpacity(0.5),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: const Color(0xFF00ffff).withOpacity(0.3),
                        width: 1,
                      ),
                    ),
                    child: TextField(
                      controller: _messageController,
                      onChanged: _handleMessageInput,
                      onSubmitted: (_) => _sendMessage(),
                      enabled:
                          !_isRecording &&
                          !_isSendingMedia &&
                          (!_isNinjaChat || widget.chat.chatAccepted),
                      style: const TextStyle(color: Colors.white, fontSize: 16),
                      decoration: InputDecoration(
                        hintText:
                            _isRecording
                                ? 'Recording...'
                                : (_isNinjaChat && !widget.chat.chatAccepted)
                                ? 'Waiting for chat to be accepted...'
                                : 'Type a message or use /😉 for AI help...',
                        hintStyle: TextStyle(
                          color: const Color(0xFF9CABBA).withOpacity(0.7),
                          fontSize: 16,
                        ),
                        border: InputBorder.none,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 12,
                        ),
                      ),
                      maxLines: 4,
                      minLines: 1,
                    ),
                  ),
                ),
                const SizedBox(width: 12),

                // Send Button
                Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        const Color(0xFF00ffff),
                        const Color(0xFF00ffff).withOpacity(0.8),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF00ffff).withOpacity(0.3),
                        blurRadius: 8,
                        spreadRadius: 0,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: IconButton(
                    icon:
                        _isSending || _isSendingMedia
                            ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                valueColor: AlwaysStoppedAnimation<Color>(
                                  Color(0xFF111418),
                                ),
                              ),
                            )
                            : const Icon(
                              Icons.send,
                              color: Color(0xFF111418),
                              size: 20,
                            ),
                    onPressed:
                        (_isSending ||
                                _isSendingMedia ||
                                _isRecording ||
                                (_isNinjaChat && !widget.chat.chatAccepted))
                            ? null
                            : _sendMessage,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  void _viewUserProfile() {
    if (kDebugMode) {
      print('=== BYPASSING PREVIEW - GOING DIRECTLY TO PROFILE VIEW ===');
    }
    if (kDebugMode) {
      print('User: ${widget.otherUser.name}');
    }

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ProfilePreviewScreen(user: widget.otherUser),
      ),
    );

    if (kDebugMode) {
      print('=== END DIRECT PROFILE VIEW NAVIGATION ===');
    }
  }

  void _showEncryptionInfo() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF1a1a2e),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(
            color: _isNinjaChat 
                ? const Color(0xFF6a4c93).withOpacity(0.3)
                : const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
        ),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: _isNinjaChat
                      ? [
                          const Color(0xFF6a4c93).withOpacity(0.2),
                          const Color(0xFF6a4c93).withOpacity(0.1),
                        ]
                      : [
                          const Color(0xFF00ffff).withOpacity(0.2),
                          const Color(0xFF00ffff).withOpacity(0.1),
                        ],
                ),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(
                _isNinjaChat ? Icons.security : Icons.verified_user,
                color: _isNinjaChat ? const Color(0xFF6a4c93) : const Color(0xFF00ffff),
                size: 24,
              ),
            ),
            const SizedBox(width: 12),
            const Text(
              'Encryption Info',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (_isNinjaChat) ...[
              const Text(
                'Ninja Mode Security',
                style: TextStyle(
                  color: Color(0xFF6a4c93),
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'This conversation uses end-to-end encryption with enhanced anonymity features. Your messages are protected with:',
                style: TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 14,
                ),
              ),
              const SizedBox(height: 12),
              _buildSecurityFeature('🔐', 'End-to-end encryption'),
              _buildSecurityFeature('🥷', 'Anonymous identity protection'),
              _buildSecurityFeature('🛡️', 'Enhanced privacy controls'),
              _buildSecurityFeature('🔄', 'Secure key rotation'),
            ] else ...[
              const Text(
                'Standard Encryption',
                style: TextStyle(
                  color: Color(0xFF00ffff),
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'This conversation is encrypted in transit to protect your privacy:',
                style: TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 14,
                ),
              ),
              const SizedBox(height: 12),
              _buildSecurityFeature('🔒', 'Messages encrypted in transit'),
              _buildSecurityFeature('🛡️', 'Secure data transmission'),
              _buildSecurityFeature('🔐', 'Protected against interception'),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'Got it',
              style: TextStyle(
                color: Color(0xFF00ffff),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSecurityFeature(String emoji, String description) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Text(emoji, style: const TextStyle(fontSize: 16)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              description,
              style: const TextStyle(
                color: Color(0xFF9CABBA),
                fontSize: 14,
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _showChatOptions() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder:
          (context) => Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF1a1a2e).withOpacity(0.95),
                  const Color(0xFF111418).withOpacity(0.95),
                ],
              ),
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(24),
                topRight: Radius.circular(24),
              ),
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: SafeArea(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    margin: const EdgeInsets.symmetric(vertical: 12),
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: const Color(0xFF00ffff).withOpacity(0.3),
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  ListTile(
                    leading: const Icon(Icons.person, color: Color(0xFF00ffff)),
                    title: const Text(
                      'View Profile',
                      style: TextStyle(color: Colors.white),
                    ),
                    onTap: () {
                      Navigator.pop(context);
                      _viewUserProfile();
                    },
                  ),
                  ListTile(
                    leading: Icon(
                      _isNinjaChat ? Icons.security : Icons.verified_user,
                      color: _isNinjaChat ? const Color(0xFF6a4c93) : const Color(0xFF00ffff),
                    ),
                    title: const Text(
                      'Encryption Info',
                      style: TextStyle(color: Colors.white),
                    ),
                    onTap: () {
                      Navigator.pop(context);
                      _showEncryptionInfo();
                    },
                  ),
                  ListTile(
                    leading: const Icon(Icons.block, color: Colors.red),
                    title: const Text(
                      'Block User',
                      style: TextStyle(color: Colors.red),
                    ),
                    onTap: () {
                      Navigator.pop(context);
                    },
                  ),
                  ListTile(
                    leading: const Icon(Icons.report, color: Colors.orange),
                    title: const Text(
                      'Report User',
                      style: TextStyle(color: Colors.orange),
                    ),
                    onTap: () {
                      Navigator.pop(context);
                    },
                  ),
                  const SizedBox(height: 20),
                ],
              ),
            ),
          ),
    );
  }

  // ==================== MEDIA MESSAGING FUNCTIONS ====================

  Future<void> _showImagePicker() async {
    showEnhancedImagePicker(
      context: context,
      onImageSelected: (imagePath) async {
        await _sendImageMessage(imagePath);
      },
      enableLiveCamera: true,
      enableFilters: true,
      enableVideo: false,
    );
  }

  Future<void> _sendImageMessage(String imagePath, {String? caption}) async {
    if (kDebugMode) {
      print('📤 Starting image send: $imagePath');
    }
    setState(() {
      _isSendingMedia = true;
    });

    try {
      // Prevent sending media in unrevealed anonymous ninja/profile-secret chats
      if (_isNinjaChat && !_profileRevealed) {
        _showSnackBar(
          'Cannot send images until this secret chat is revealed',
          isError: true,
        );
        return;
      }
      // Show caption dialog if needed
      String? finalCaption = caption;
      if (finalCaption == null) {
        if (kDebugMode) {
          print('💬 Showing caption dialog');
        }
        finalCaption = await _showCaptionDialog();
      }
      if (kDebugMode) {
        print('📝 Using caption: "$finalCaption"');
      }

      if (kDebugMode) {
        print('🚀 Sending image to API...');
      }
      final response = await _chatService.sendImageMessage(
        _activeChatId,
        imagePath,
        caption: finalCaption,
      );
      if (kDebugMode) {
        print('📥 Image API response: $response');
      }

      if (response['success'] == true || response['message'] != null) {
        if (kDebugMode) {
          print('✅ Image sent successfully, refreshing messages');
        }
        await _loadMessages();
        _showSnackBar('Image sent successfully!');
      } else {
        if (kDebugMode) {
          print('❌ Image send failed: $response');
        }
        _showSnackBar('Failed to send image', isError: true);
      }
    } catch (e) {
      if (kDebugMode) {
        print('❌ Error sending image: $e');
      }
      _showSnackBar('Error sending image: ${e.toString()}', isError: true);
    } finally {
      if (mounted) {
        setState(() {
          _isSendingMedia = false;
        });
      }
    }
  }

  Future<String?> _showCaptionDialog() async {
    final controller = TextEditingController();

    return showDialog<String>(
      context: context,
      builder:
          (context) => AlertDialog(
            backgroundColor: const Color(0xFF1a1a2e),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
              side: BorderSide(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
            ),
            title: const Text(
              'Add Caption (Optional)',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontSize: 18,
                fontWeight: FontWeight.w600,
              ),
            ),
            content: TextField(
              controller: controller,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Write a caption...',
                hintStyle: TextStyle(
                  color: const Color(0xFF9CABBA).withOpacity(0.7),
                ),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                  ),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: const BorderSide(color: Color(0xFF00ffff)),
                ),
              ),
              maxLines: 3,
              minLines: 1,
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context, ''),
                child: const Text(
                  'Skip',
                  style: TextStyle(color: Color(0xFF9CABBA)),
                ),
              ),
              TextButton(
                onPressed: () => Navigator.pop(context, controller.text.trim()),
                child: const Text(
                  'Send',
                  style: TextStyle(color: Color(0xFF00ffff)),
                ),
              ),
            ],
          ),
    );
  }

  Future<void> _startRecording() async {
    try {
      // Request microphone permission
      final status = await Permission.microphone.request();
      if (status != PermissionStatus.granted) {
        _showSnackBar(
          'Microphone permission is required for voice messages',
          isError: true,
        );
        return;
      }

      // Get temporary directory for recording
      final directory = await getTemporaryDirectory();
      final fileName = 'voice_${DateTime.now().millisecondsSinceEpoch}.aac';
      _recordingPath = '${directory.path}/$fileName';

      if (kDebugMode) {
        print('🎤 Recording to: $_recordingPath');
      }

      // Start recording with flutter_sound - using AAC format for better server compatibility
      await _audioRecorder.startRecorder(
        toFile: _recordingPath!,
        codec:
            Codec
                .aacADTS, // Changed from aacMP4 to aacADTS for better compatibility
      );

      setState(() {
        _isRecording = true;
      });

      _showSnackBar('Voice recording started - using AAC format');
    } catch (e) {
      _showSnackBar(
        'Failed to start recording: ${e.toString()}',
        isError: true,
      );
    }
  }

  Future<void> _stopRecording() async {
    try {
      final path = await _audioRecorder.stopRecorder();

      setState(() {
        _isRecording = false;
      });

      if (path != null && await File(path).exists()) {
        await _sendVoiceMessage(path);
      } else {
        _showSnackBar('Recording failed or file not found', isError: true);
      }
    } catch (e) {
      setState(() {
        _isRecording = false;
      });
      _showSnackBar('Failed to stop recording: ${e.toString()}', isError: true);
    }
  }

  Future<void> _sendVoiceMessage(String voicePath) async {
    if (kDebugMode) {
      print('🎤 Starting voice send: $voicePath');
    }
    setState(() {
      _isSendingMedia = true;
    });

    try {
      // Prevent sending voice in unrevealed anonymous ninja/profile-secret chats
      if (_isNinjaChat && !_profileRevealed) {
        _showSnackBar(
          'Cannot send voice messages until this secret chat is revealed',
          isError: true,
        );
        return;
      }
      if (kDebugMode) {
        print('🚀 Sending voice to API...');
      }
      final response = await _chatService.sendVoiceMessage(
        _activeChatId,
        voicePath,
      );
      if (kDebugMode) {
        print('📥 Voice API response: $response');
      }

      if (response['success'] == true || response['message'] != null) {
        if (kDebugMode) {
          print('✅ Voice sent successfully, refreshing messages');
        }
        await _loadMessages();
        _showSnackBar('Voice message sent successfully!');
      } else {
        if (kDebugMode) {
          print('❌ Voice send failed: $response');
        }
        _showSnackBar('Failed to send voice message', isError: true);
      }
    } catch (e) {
      if (kDebugMode) {
        print('❌ Error sending voice: $e');
      }
      _showSnackBar(
        'Error sending voice message: ${e.toString()}',
        isError: true,
      );
    } finally {
      if (mounted) {
        setState(() {
          _isSendingMedia = false;
        });
      }

      // Clean up the temporary file
      try {
        if (kDebugMode) {
          print('🗑️ Cleaning up temporary voice file');
        }
        if (await File(voicePath).exists()) {
          await File(voicePath).delete();
          if (kDebugMode) {
            print('✅ Temporary file deleted');
          }
        }
      } catch (e) {
        if (kDebugMode) {
          print('⚠️ Failed to delete temporary file: $e');
        }
      }
    }
  }

  @override
  void dispose() {
    _messageController.dispose();
    _scrollController.dispose();
    _messagePollingTimer?.cancel();
    _audioRecorder.closeRecorder();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }
}
