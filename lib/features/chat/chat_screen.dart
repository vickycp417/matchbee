import 'dart:async';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/core/services/chat/chat_api_service.dart';
import 'package:matchgpt/shared/widgets/chat/ai_suggestion_widget.dart';
import 'package:matchgpt/shared/widgets/home/profile_preview_sheet.dart';
import 'package:matchgpt/shared/models/models.dart';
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

  // AI suggestion states
  List<String> _aiSuggestions = [];
  String _aiMood = '';
  bool _isLoadingSuggestions = false;
  List<AIEmojiModel> _supportedEmojis = [];

  // Message polling timer
  Timer? _messagePollingTimer;
  bool _isAppInForeground = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _initializeChat();
    _loadSupportedEmojis();
    _startMessagePolling();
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
    await _loadMessages();
    await _markMessagesAsSeen();
  }

  Future<void> _loadSupportedEmojis() async {
    try {
      final response = await _chatService.getSupportedAIEmojis();
      
      if (mounted) {
        setState(() {
          if (response['emojis'] != null) {
            _supportedEmojis = (response['emojis'] as List)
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
      AIEmojiModel(emoji: '😉', mood: 'Flirty', tone: 'playful and charming', example: 'That smile of yours is absolutely captivating 😉'),
      AIEmojiModel(emoji: '😏', mood: 'Playful', tone: 'teasing and confident', example: 'I bet you say that to all the matches 😏'),
      AIEmojiModel(emoji: '😎', mood: 'Confident', tone: 'cool and casual', example: 'Just living my best life, you know 😎'),
      AIEmojiModel(emoji: '😈', mood: 'Naughty', tone: 'bold and suggestive', example: 'I have some wicked ideas for our date 😈'),
      AIEmojiModel(emoji: '😁', mood: 'Friendly', tone: 'warm and approachable', example: 'Your energy is absolutely contagious! 😁'),
      AIEmojiModel(emoji: '😌', mood: 'Smooth', tone: 'suave and relaxed', example: 'Taking it easy and enjoying the moment 😌'),
      AIEmojiModel(emoji: '💫', mood: 'Romantic', tone: 'sweet and dreamy', example: 'You make my heart skip like stars in the night 💫'),
      AIEmojiModel(emoji: '🙃', mood: 'Sarcastic', tone: 'witty and clever', example: 'Oh sure, because normal conversations are overrated 🙃'),
      AIEmojiModel(emoji: '🚀', mood: 'Adventurous', tone: 'exciting and bold', example: 'Ready to blast off on an epic adventure together? 🚀'),
      AIEmojiModel(emoji: '💘', mood: 'Cheesy', tone: 'cute and over-the-top', example: 'You must be a magician because you made my heart disappear 💘'),
      AIEmojiModel(emoji: '🤔', mood: 'Curious', tone: 'thoughtful and intriguing', example: 'I wonder what secrets hide behind that beautiful smile 🤔'),
      AIEmojiModel(emoji: '🤫', mood: 'Mysterious', tone: 'secretive and alluring', example: 'I know something that would make you smile 🤫'),
      AIEmojiModel(emoji: '🫶', mood: 'Cute', tone: 'adorable and sweet', example: 'You bring out the best kind of butterflies 🫶'),
      AIEmojiModel(emoji: '😊', mood: 'Complimentary', tone: 'genuine and appreciative', example: 'Your positive vibes are absolutely wonderful 😊'),
    ];
  }

  Future<void> _loadMessages() async {
    try {
      final response = await _chatService.getChatHistory(widget.chat.id);
      
      if (mounted) {
        setState(() {
          if (response['messages'] != null) {
            _messages = (response['messages'] as List)
                .map((msg) => MessageModel.fromJson(msg))
                .toList();
            
            _messages.sort((a, b) => a.timestamp.compareTo(b.timestamp));
          }
          _isLoading = false;
        });
        
        _scrollToBottom();
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
        _showSnackBar('Failed to load messages: ${e.toString()}', isError: true);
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
      await _chatService.sendMessage(widget.chat.id, content);
      _messageController.clear();
      await _loadMessages();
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

  Future<void> _getAISuggestions(String slashMessage) async {
    if (!slashMessage.startsWith('/')) return;
    
    setState(() {
      _isLoadingSuggestions = true;
    });

    try {
      final response = await _chatService.getAISuggestions(widget.chat.id, slashMessage);
      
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
      builder: (context) => Container(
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
        child: _supportedEmojis.isEmpty
            ? _buildEmojiLoadingState()
            : AIEmojiSelector(
                emojis: _supportedEmojis,
                onEmojiSelected: (emoji) {
                  _messageController.text = '/$emoji ';
                  _messageController.selection = TextSelection.fromPosition(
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
          style: TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 14,
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Future<void> _markMessagesAsSeen() async {
    try {
      await _chatService.markMessagesAsSeen(widget.chat.id);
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
                    color: isError 
                        ? Colors.red.withOpacity(0.2)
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
              color: isError 
                  ? Colors.red.withOpacity(0.3)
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
                  color: widget.otherUser.isOnline 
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
                backgroundImage: widget.otherUser.profilePictures.isNotEmpty
                    ? NetworkImage(widget.otherUser.profilePictures.first)
                    : null,
                child: widget.otherUser.profilePictures.isEmpty
                    ? const Icon(
                        Icons.person,
                        color: Color(0xFF00ffff),
                        size: 20,
                      )
                    : null,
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
                      color: widget.otherUser.isOnline 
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
        final showAvatar = index == _messages.length - 1 ||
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

  Widget _buildModernMessageBubble(MessageModel message, bool isMyMessage, bool showAvatar) {
    return Container(
      margin: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: isMyMessage ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!isMyMessage && showAvatar)
            Container(
              margin: const EdgeInsets.only(right: 8),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: const Color(0xFF00ffff).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: CircleAvatar(
                radius: 16,
                backgroundColor: const Color(0xFF1a1a2e),
                backgroundImage: message.sender?.profilePictures.isNotEmpty == true
                    ? NetworkImage(message.sender!.profilePictures.first)
                    : null,
                child: message.sender?.profilePictures.isEmpty != false
                    ? const Icon(
                        Icons.person,
                        color: Color(0xFF00ffff),
                        size: 16,
                      )
                    : null,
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
                  colors: isMyMessage
                      ? [
                          const Color(0xFF00ffff),
                          const Color(0xFF00ffff).withOpacity(0.8),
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
                  color: isMyMessage
                      ? Colors.transparent
                      : const Color(0xFF00ffff).withOpacity(0.2),
                  width: 1,
                ),
                boxShadow: [
                  BoxShadow(
                    color: isMyMessage
                        ? const Color(0xFF00ffff).withOpacity(0.2)
                        : const Color(0xFF000000).withOpacity(0.1),
                    blurRadius: 8,
                    spreadRadius: 0,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      message.content,
                      style: TextStyle(
                        color: isMyMessage
                            ? const Color(0xFF111418)
                            : const Color(0xFFFFFFFF),
                        fontSize: 16,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _formatModernMessageTime(message.timestamp),
                          style: TextStyle(
                            color: isMyMessage
                                ? const Color(0xFF111418).withOpacity(0.7)
                                : const Color(0xFF9CABBA),
                            fontSize: 12,
                          ),
                        ),
                        if (isMyMessage) ...[
                          const SizedBox(width: 4),
                          Icon(
                            message.status == 'seen' ? Icons.done_all : Icons.done,
                            size: 14,
                            color: message.status == 'seen'
                                ? const Color(0xFF111418)
                                : const Color(0xFF111418).withOpacity(0.7),
                          ),
                        ],
                      ],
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
    if (_aiSuggestions.isEmpty && !_isLoadingSuggestions) return const SizedBox.shrink();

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
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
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
        child: Row(
          children: [
            // AI Emoji Button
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
            const SizedBox(width: 12),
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
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                  ),
                  decoration: InputDecoration(
                    hintText: 'Type a message or use /😉 for AI help...',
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
                icon: _isSending
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF111418)),
                        ),
                      )
                    : const Icon(
                        Icons.send,
                        color: Color(0xFF111418),
                        size: 20,
                      ),
                onPressed: _isSending ? null : _sendMessage,
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _viewUserProfile() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (context) => ProfilePreviewSheet(
        user: widget.otherUser,
        onLike: () {
          Navigator.pop(context);
        },
        onPass: () {
          Navigator.pop(context);
        },
        onViewFull: () {
          Navigator.pop(context);
        },
        showActionButtons: false,
      ),
    );
  }

  void _showChatOptions() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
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

  @override
  void dispose() {
    _messageController.dispose();
    _scrollController.dispose();
    _messagePollingTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }
}