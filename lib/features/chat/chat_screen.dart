import 'dart:async';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/core/services/chat/chat_api_service.dart';
import 'package:matchgpt/shared/widgets/chat/ai_suggestion_widget.dart';
import 'package:matchgpt/shared/widgets/home/profile_preview_sheet.dart';
import 'package:matchgpt/core/services/profile/user_api_service.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/shared/widgets/loading_widget.dart';
import 'package:matchgpt/app/routes/app_routes.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../home/home_screen.dart';
import '../discovery/discovery_screen.dart';
import '../matching/matches_screen.dart';
import '../profile/profile_screen.dart';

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
    // Poll for new messages every 10 seconds, but only when app is active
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
    
    // Load messages immediately when app comes to foreground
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
      if (response['emojis'] != null) {
        setState(() {
          _supportedEmojis =
              (response['emojis'] as List)
                  .map((emoji) => AIEmojiModel.fromJson(emoji))
                  .toList();
        });
      }
    } catch (e) {
      // Silently fail - not critical
    }
  }

  Future<void> _loadMessages() async {
    if (!mounted) return;

    // Only show loading indicator on initial load
    if (_messages.isEmpty) {
      setState(() => _isLoading = true);
    }

    try {
      final response = await _chatService.getChatHistory(widget.chat.id);

      // Print messages list response
      print('Messages Response: ${response['messages']}');

      final messages =
          (response['messages'] as List?)
              ?.map((msg) => MessageModel.fromJson(msg))
              .toList() ??
          [];

      if (mounted) {
        setState(() {
          // Sort messages by timestamp to ensure chronological order (oldest first)
          _messages =
              messages..sort((a, b) => a.timestamp.compareTo(b.timestamp));
          _isLoading = false;
        });
        _scrollToBottom();
      }
    } catch (e) {
      print('Load Messages Error: $e');

      if (mounted) {
        setState(() => _isLoading = false);
        _showSnackBar('Failed to load messages');
      }
    }
  }

  Future<void> _sendMessage() async {
    final content = _messageController.text.trim();
    if (content.isEmpty || _isSending) return;

    setState(() {
      _isSending = true;
      _messageController.clear();
      _aiSuggestions = []; // Clear suggestions when sending a message
    });

    try {
      final response = await _chatService.sendMessage(widget.chat.id, content);

      if (response['messageId'] != null || response['message'] != null) {
        // Reload messages from server to get the latest state
        await _loadMessages();
      } else {
        _showSnackBar('Failed to send message');
      }
    } catch (e) {
      _showSnackBar('Error sending message: ${e.toString()}');
    } finally {
      setState(() => _isSending = false);
    }
  }

  Future<void> _getAISuggestions(String slashMessage) async {
    if (_isLoadingSuggestions) return;

    setState(() {
      _isLoadingSuggestions = true;
    });

    try {
      final response = await _chatService.getAISuggestions(
        widget.chat.id,
        slashMessage,
      );

      if (response['suggestions'] != null) {
        setState(() {
          _aiSuggestions = List<String>.from(response['suggestions']);
          _aiMood = response['mood'] ?? 'Helpful';
        });
      }
    } catch (e) {
      // Silently fail - not critical for UX
    } finally {
      setState(() {
        _isLoadingSuggestions = false;
      });
    }
  }

  void _handleMessageInput(String value) {
    // Check for slash commands for AI suggestions
    if (value.startsWith('/')) {
      final slashParts = value.split(' ');
      if (slashParts.isNotEmpty && slashParts[0].length > 1) {
        // Only trigger if there's an actual emoji after the slash
        _getAISuggestions(value);
      }
    } else if (_aiSuggestions.isNotEmpty) {
      // Clear suggestions if user is no longer using a slash command
      setState(() {
        _aiSuggestions = [];
      });
    }
  }

  void _showEmojiSelector() {
    if (_supportedEmojis.isEmpty) {
      _showSnackBar('Loading AI emojis...');
      _loadSupportedEmojis();
      return;
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder:
          (context) => SizedBox(
            height: MediaQuery.of(context).size.height * 0.6,
            child: AIEmojiSelector(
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

  Future<void> _markMessagesAsSeen() async {
    try {
      await _chatService.markMessagesAsSeen(widget.chat.id);
    } catch (e) {
      // Silently fail - not critical
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  void _showSnackBar(String message) {
    if (mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      appBar: _buildAppBar(themeManager),
      body: Column(
        children: [
          Expanded(child: _buildMessagesList(themeManager)),
          if (_aiSuggestions.isNotEmpty)
            _buildAISuggestionsSection(),
          _buildMessageInput(themeManager),
        ],
      ),
      bottomNavigationBar: _buildBottomNavigation(),
    );
  }

  PreferredSizeWidget _buildAppBar(ThemeManager themeManager) {
    return AppBar(
      backgroundColor: const Color(0xFF111418),
      elevation: 0,
      leading: IconButton(
        icon: const Icon(Icons.arrow_back, color: Colors.white),
        onPressed: () => Navigator.pop(context),
      ),
      title: GestureDetector(
        onTap: _viewUserProfile,
        child: Column(
          children: [
            Text(
              widget.otherUser.name,
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            Text(
              widget.otherUser.isOnline ? 'Online' : 'Offline',
              style: const TextStyle(
                fontSize: 12,
                color: Color(0xFF94A3B8),
              ),
            ),
          ],
        ),
      ),
      centerTitle: true,
      actions: [
        IconButton(
          icon: const Icon(Icons.videocam, color: Colors.white),
          onPressed: () => _showSnackBar('Video call coming soon!'),
        ),
      ],
    );
  }

  Widget _buildMessagesList(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Loading messages...');
    }

    if (_messages.isEmpty) {
      return _buildEmptyState(themeManager);
    }

    return RefreshIndicator(
      onRefresh: _loadMessages,
      child: ListView.builder(
        controller: _scrollController,
        padding: const EdgeInsets.all(16),
        itemCount: _messages.length,
        itemBuilder: (context, index) {
          final message = _messages[index];
          final isMe = message.senderId == _currentUserId;
          return _buildMessageBubble(message, isMe, themeManager);
        },
      ),
    );
  }

  Widget _buildMessageBubble(
    MessageModel message,
    bool isMe,
    ThemeManager themeManager,
  ) {
    // Get the correct profile picture for the sender
    String? senderProfilePic;

    // First try to get profile picture from message sender data
    if (message.sender?.profilePictures.isNotEmpty == true) {
      senderProfilePic = message.sender!.profilePictures.first;
    } else if (!isMe && widget.otherUser.profilePictures.isNotEmpty) {
      // Fallback to otherUser profile picture only for other user's messages
      senderProfilePic = widget.otherUser.profilePictures.first;
    }

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
      child: Row(
        mainAxisAlignment:
            isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!isMe) ...[
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                image: senderProfilePic != null
                    ? DecorationImage(
                        image: NetworkImage(senderProfilePic),
                        fit: BoxFit.cover,
                      )
                    : null,
                color: const Color(0xFF283039),
              ),
              child: senderProfilePic == null
                  ? const Icon(Icons.person, size: 16, color: Colors.white54)
                  : null,
            ),
            const SizedBox(width: 12),
          ],
          Flexible(
            child: Column(
              crossAxisAlignment:
                  isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
              children: [
                Container(
                  constraints: BoxConstraints(
                    maxWidth: MediaQuery.of(context).size.width * 0.75,
                  ),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: isMe ? const Color(0xFF0D7FF2) : const Color(0xFF283039),
                    borderRadius: BorderRadius.only(
                      topLeft: const Radius.circular(16),
                      topRight: const Radius.circular(16),
                      bottomLeft: isMe ? const Radius.circular(16) : const Radius.circular(4),
                      bottomRight: isMe ? const Radius.circular(4) : const Radius.circular(16),
                    ),
                  ),
                  child: Text(
                    message.content,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 16,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (isMe) ...[
            const SizedBox(width: 12),
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                image: senderProfilePic != null
                    ? DecorationImage(
                        image: NetworkImage(senderProfilePic),
                        fit: BoxFit.cover,
                      )
                    : null,
                color: const Color(0xFF0D7FF2),
              ),
              child: senderProfilePic == null
                  ? const Icon(Icons.person, size: 16, color: Colors.white)
                  : null,
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildMessageInput(ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      color: const Color(0xFF111418),
      child: Row(
        children: [
          Expanded(
            child: Container(
              decoration: BoxDecoration(
                color: const Color(0xFF283039),
                borderRadius: BorderRadius.circular(25),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _messageController,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                      ),
                      decoration: const InputDecoration(
                        hintText: 'Type a message...',
                        hintStyle: TextStyle(
                          color: Color(0xFF94A3B8),
                        ),
                        border: InputBorder.none,
                        contentPadding: EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 12,
                        ),
                      ),
                      maxLines: null,
                      textCapitalization: TextCapitalization.sentences,
                      onChanged: _handleMessageInput,
                      onSubmitted: (_) => _sendMessage(),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(
                      Icons.image,
                      color: Color(0xFF94A3B8),
                      size: 20,
                    ),
                    onPressed: () => _showSnackBar('Image sharing coming soon!'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 8),
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: const Color(0xFF0D7FF2),
              borderRadius: BorderRadius.circular(24),
            ),
            child: IconButton(
              icon: _isSending
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.send, color: Colors.white),
              onPressed: _isSending ? null : _sendMessage,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.chat_bubble_outline,
            size: 80,
            color: themeManager.textColor.withAlpha(77), // 0.3 * 255 = 77
          ),
          const SizedBox(height: 16),
          Text(
            'Start the conversation!',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor.withAlpha(179), // 0.7 * 255 = 179
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Say hello to ${widget.otherUser.name}',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withAlpha(128), // 0.5 * 255 = 128
            ),
          ),
        ],
      ),
    );
  }

  String _formatMessageTime(DateTime timestamp) {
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

  void _showChatOptions() {
    showModalBottomSheet(
      context: context,
      builder:
          (context) => Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.person),
                title: const Text('View Profile'),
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
                  _showBlockConfirmation();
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
                  _showReportDialog();
                },
              ),
            ],
          ),
    );
  }

  Future<void> _viewUserProfile() async {
    debugPrint('Loading full profile for: ${widget.otherUser.name}');
    
    // Show loading indicator
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => const Center(
        child: CircularProgressIndicator(),
      ),
    );

    try {
      // Fetch full user profile
      final userApiService = UserApiService();
      final response = await userApiService.getUserProfile(widget.otherUser.id);
      
      // Hide loading indicator
      if (mounted) Navigator.pop(context);
      
      // Parse user data
      UserModel fullUser;
      if (response['user'] != null) {
        fullUser = UserModel.fromJson(response['user']);
      } else if (response.containsKey('_id') || response.containsKey('id')) {
        // API returns user data directly
        fullUser = UserModel.fromJson(response);
      } else {
        // Fallback to basic user data
        fullUser = widget.otherUser;
      }
      
      debugPrint('Full user data loaded: ${fullUser.toJson()}');
      
      // Show profile preview sheet with full data
      if (mounted) {
        showModalBottomSheet(
          context: context,
          isScrollControlled: true,
          backgroundColor: Colors.transparent,
          builder: (context) => ProfilePreviewSheet(
            user: fullUser,
            showActionButtons: false, // Hide Like/Pass buttons in chat context
            onLike: () {
              Navigator.pop(context);
              _showSnackBar('Like functionality coming soon!');
            },
            onPass: () {
              Navigator.pop(context);
              _showSnackBar('Pass functionality coming soon!');
            },
            onViewFull: () {
              Navigator.pop(context);
              // Navigate to full profile if needed
              Navigator.pushNamed(
                context,
                AppRoutes.profileView,
                arguments: fullUser,
              );
            },
          ),
        );
      }
    } catch (e) {
      debugPrint('Error loading full profile: $e');
      
      // Hide loading indicator
      if (mounted) Navigator.pop(context);
      
      // Show profile preview with basic data as fallback
      if (mounted) {
        showModalBottomSheet(
          context: context,
          isScrollControlled: true,
          backgroundColor: Colors.transparent,
          builder: (context) => ProfilePreviewSheet(
            user: widget.otherUser,
            showActionButtons: false, // Hide Like/Pass buttons in chat context
            onLike: () {
              Navigator.pop(context);
              _showSnackBar('Like functionality coming soon!');
            },
            onPass: () {
              Navigator.pop(context);
              _showSnackBar('Pass functionality coming soon!');
            },
            onViewFull: () {
              Navigator.pop(context);
              Navigator.pushNamed(
                context,
                AppRoutes.profileView,
                arguments: widget.otherUser,
              );
            },
          ),
        );
      }
      
      _showSnackBar('Could not load full profile details');
    }
  }

  void _showBlockConfirmation() {
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            title: const Text('Block User'),
            content: Text(
              'Are you sure you want to block ${widget.otherUser.name}?',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Cancel'),
              ),
              TextButton(
                onPressed: () {
                  Navigator.pop(context);
                  _blockUser();
                },
                style: TextButton.styleFrom(foregroundColor: Colors.red),
                child: const Text('Block'),
              ),
            ],
          ),
    );
  }

  Future<void> _blockUser() async {
    try {
      // Show loading indicator
      _showSnackBar('Blocking user...');

      // Call the API to block the user
      final response = await ApiService().post(
        '/api/users/block/${widget.otherUser.id}',
        {},
        headers: await _chatService.getAuthHeaders(),
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        _showSnackBar('User blocked successfully');
        // Return to previous screen
        if (mounted) {
          Navigator.pop(context);
        }
      } else {
        _showSnackBar('Failed to block user');
      }
    } catch (e) {
      _showSnackBar('Error blocking user: ${e.toString()}');
    }
  }

  void _showReportDialog() {
    final reportReasonController = TextEditingController();

    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            title: const Text('Report User'),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Text('Why are you reporting this user?'),
                const SizedBox(height: 16),
                TextField(
                  controller: reportReasonController,
                  decoration: const InputDecoration(
                    hintText: 'Please provide details',
                    border: OutlineInputBorder(),
                  ),
                  maxLines: 3,
                ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Cancel'),
              ),
              TextButton(
                onPressed: () {
                  Navigator.pop(context);
                  _reportUser(reportReasonController.text);
                },
                style: TextButton.styleFrom(foregroundColor: Colors.orange),
                child: const Text('Report'),
              ),
            ],
          ),
    );
  }

  Future<void> _reportUser(String reason) async {
    if (reason.trim().isEmpty) {
      _showSnackBar('Please provide a reason for reporting');
      return;
    }

    try {
      // Show loading indicator
      _showSnackBar('Submitting report...');

      // Call the API to report the user
      final response = await ApiService().post(
        '/api/users/report/${widget.otherUser.id}',
        {'reason': reason},
        headers: await _chatService.getAuthHeaders(),
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        _showSnackBar('Report submitted successfully');
      } else {
        _showSnackBar('Failed to submit report');
      }
    } catch (e) {
      _showSnackBar('Error submitting report: ${e.toString()}');
    }
  }

  Widget _buildAISuggestionsSection() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.auto_awesome,
                color: Color(0xFF0D7FF2),
                size: 16,
              ),
              const SizedBox(width: 8),
              Text(
                'AI Suggestions',
                style: TextStyle(
                  color: Colors.grey[300],
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 40,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              itemCount: _aiSuggestions.length,
              itemBuilder: (context, index) {
                final suggestion = _aiSuggestions[index];
                return Container(
                  margin: const EdgeInsets.only(right: 8),
                  child: GestureDetector(
                    onTap: () {
                      _messageController.text = suggestion;
                      setState(() {
                        _aiSuggestions = [];
                      });
                      FocusScope.of(context).requestFocus(FocusNode());
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFF181D23),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: const Color(0xFF283039),
                        ),
                      ),
                      child: Text(
                        suggestion,
                        style: const TextStyle(
                          color: Color(0xFF9CABBA),
                          fontSize: 14,
                        ),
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

  Widget _buildBottomNavigation() {
    return Container(
      decoration: const BoxDecoration(
        color: Color(0xFF1B2127),
        border: Border(top: BorderSide(color: Color(0xFF283039))),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _buildNavItem(Icons.home, 'Home', false, () {
                Navigator.pushReplacement(
                  context,
                  MaterialPageRoute(builder: (_) => const HomeScreen()),
                );
              }),
              _buildNavItem(Icons.explore, 'Discover', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const DiscoveryScreen()),
                );
              }),
              _buildNavItem(Icons.people, 'Matches', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const MatchesScreen()),
                );
              }),
              _buildNavItem(Icons.chat, 'Messages', true, () {
                // Current screen - Messages
              }),
              _buildNavItem(Icons.person, 'Profile', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const ProfileScreen()),
                );
              }),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNavItem(
    IconData icon,
    String label,
    bool isActive,
    VoidCallback onTap,
  ) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              color:
                  isActive ? const Color(0xFF0D7FF2) : const Color(0xFF9CABBA),
              size: 24,
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color:
                    isActive
                        ? const Color(0xFF0D7FF2)
                        : const Color(0xFF9CABBA),
                fontSize: 12,
                fontWeight: isActive ? FontWeight.bold : FontWeight.normal,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _messageController.dispose();
    _scrollController.dispose();
    _messagePollingTimer?.cancel();
    super.dispose();
  }
}
