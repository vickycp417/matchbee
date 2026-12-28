import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/core/services/chat/chat_api_service.dart';
import 'package:matchgpt/shared/models/chat_model.dart';
import 'package:matchgpt/shared/widgets/common/safe_network_image.dart';
import 'package:flutter/material.dart';
import '../../shared/widgets/navigation/unified_bottom_navigation.dart';

import 'chat_screen.dart';
import 'chat_debug_screen.dart';
import '../ninja/ninja_requests_screen.dart';

class ChatListScreen extends StatefulWidget {
  final bool showBottomNav;
  
  const ChatListScreen({super.key, this.showBottomNav = true});

  @override
  State<ChatListScreen> createState() => _ChatListScreenState();
}

class _ChatListScreenState extends State<ChatListScreen> {
  List<ChatModel> _chats = [];
  bool _isLoading = true;
  String? _errorMessage;
  final ChatApiService _chatService = ChatApiService();
  bool _disposed = false;
  String _currentMode = 'swipeSizzle'; // Track current mode

  @override
  void initState() {
    super.initState();
    _checkAuthAndLoadChats();
  }

  Future<void> _checkAuthAndLoadChats() async {
    try {
      final token = await TokenManager().getValidToken();
      print('🔑 Current token: ${token != null ? '${token.substring(0, 20)}...' : 'null'}');
      if (token == null) {
        print('❌ No valid token found');
        setState(() {
          _errorMessage = 'Not authenticated - please login';
          _isLoading = false;
        });
        return;
      }
      
      // Test basic API connectivity first
      await _testApiConnectivity();
      
      await _loadChats();
    } catch (e) {
      print('❌ Auth check failed: $e');
      setState(() {
        _errorMessage = 'Authentication error: ${e.toString()}';
        _isLoading = false;
      });
    }
  }
  
  Future<void> _testApiConnectivity() async {
    try {
      print('🌐 Testing API connectivity...');
      final headers = await _chatService.getAuthHeaders();
      final response = await ApiService().get(
        '/api/users/me', // Simple user info endpoint
        headers: headers,
      );
      print('✅ API connectivity test: ${response.statusCode}');
    } catch (e) {
      print('❌ API connectivity test failed: $e');
    }
  }

  void _loadTestChats() {
    // Load some test chat data to verify the UI works
    setState(() {
      _chats = [];
      _isLoading = false;
      _errorMessage = 'No chats available. The API is returning 0 chats. This could mean:\n\n1. No matches have been created yet\n2. No messages have been sent\n3. Current mode filter is excluding chats\n4. User needs to match with other users first\n\nTry matching with users in the Discovery section to create chats.';
    });
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  Future<void> _loadChats() async {
    if (!mounted || _disposed) return;
    
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      print('🔄 Loading chats...');
      // Capture current mode for empty state
      final modeService = ModeService();
      final userModes = await modeService.getUserModes();
      _currentMode = userModes?['currentActiveMode'] ?? 'swipeSizzle';
      
      print('🔄 User modes from service: $userModes');
      print('📋 Current active mode: $_currentMode');
      
      List<ChatModel> chats = [];
      
      // Special handling for ninja mode - load both secret chats and regular ninja chats
      if (_currentMode == 'ninja') {
        print('🥷 Loading ninja chats (both secret and regular)...');
        chats = await _loadNinjaChats();
      } else {
        // Load regular chats for other modes
        print('💬 Loading regular chats for mode: $_currentMode');
        final response = await _chatService.getAllChats();
        print('📥 Chat API response: $response');
        
        // If there's an error in response, show it but don't throw - let user access debug
        if (response['error'] != null) {
          print('⚠️ API returned error: ${response['error']}');
          setState(() {
            _errorMessage = 'API Error: ${response['error']}';
            _isLoading = false;
          });
          return;
        }
        
        // Handle response format based on Chat.md - primary format is 'chats'
        if (response['chats'] != null) {
          print('📋 Found ${(response['chats'] as List).length} chats in response["chats"]');
          chats = (response['chats'] as List)
              .map((chat) {
                try {
                  return ChatModel.fromJson(chat);
                } catch (e) {
                  print('❌ Error parsing chat: $e');
                  print('Chat data: $chat');
                  rethrow;
                }
              })
              .toList();
        } else if (response['data'] != null) {
          // Fallback format
          print('📋 Found ${(response['data'] as List).length} chats in response["data"]');
          chats = (response['data'] as List)
              .map((chat) {
                try {
                  return ChatModel.fromJson(chat);
                } catch (e) {
                  print('❌ Error parsing chat: $e');
                  print('Chat data: $chat');
                  rethrow;
                }
              })
              .toList();
        } else {
          print('⚠️ No chats found in response - keys: ${response.keys.toList()}');
          // Show response keys to help with debugging
          setState(() {
            _errorMessage = 'Unexpected response format. Found keys: ${response.keys.join(', ')}';
            _isLoading = false;
          });
          return;
        }
      }
      
      // Sort chats by last message timestamp (most recent first)
      chats.sort((a, b) {
        if (a.lastMessage == null && b.lastMessage == null) return 0;
        if (a.lastMessage == null) return 1;
        if (b.lastMessage == null) return -1;
        return b.lastMessage!.timestamp.compareTo(a.lastMessage!.timestamp);
      });
      
      print('✅ CHATS LOADED SUCCESSFULLY');
      print('Total chats: ${chats.length}');
      for (var i = 0; i < chats.length; i++) {
        final chat = chats[i];
        print('Chat $i: ${chat.participant?.name ?? "Unknown"} - ${chat.lastMessage?.content ?? "No message"}');
      }
      
      if (!mounted || _disposed) return;
      
      setState(() {
        _chats = chats;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted || _disposed) return;
      
      print('❌ Error loading chats: $e');
      setState(() {
        _errorMessage = 'Failed to load chats: ${e.toString()}';
        _isLoading = false;
      });
    }
  }

  /// Load ninja mode chats - uses unified chat system
  Future<List<ChatModel>> _loadNinjaChats() async {
    List<ChatModel> allNinjaChats = [];
    
    try {
      // Load all ninja chats using unified system - /api/chats?mode=ninja
      print('🔍 Loading ninja chats via unified system...');
      final response = await _chatService.getChatsByMode('ninja');
      print('📥 Ninja chats response: $response');

      // Support both response formats
      List<dynamic>? chatList;
      if (response['chats'] != null && response['chats'] is List) {
        chatList = response['chats'] as List<dynamic>;
      } else if (response['data'] != null && response['data']['chats'] is List) {
        chatList = response['data']['chats'] as List<dynamic>;
      }

      if (chatList != null && chatList.isNotEmpty) {
        allNinjaChats = chatList.map((chat) => ChatModel.fromJson(chat as Map<String, dynamic>)).toList();
        print('✅ Loaded ${allNinjaChats.length} ninja chats');
      }
      
    } catch (e) {
      print('❌ Error loading ninja chats: $e');
    }
    
    return allNinjaChats;
  }



  /// Load chats for a specific mode
  Future<void> loadChatsForMode(String mode) async {
    if (!mounted || _disposed) return;
    
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await _chatService.getChatsByMode(mode);
      
      List<ChatModel> chats = [];
      
      if (response['chats'] != null) {
        chats = (response['chats'] as List)
            .map((chat) => ChatModel.fromJson(chat))
            .toList();
      }
      
      // Sort chats by last message timestamp (most recent first)
      chats.sort((a, b) {
        if (a.lastMessage == null && b.lastMessage == null) return 0;
        if (a.lastMessage == null) return 1;
        if (b.lastMessage == null) return -1;
        return b.lastMessage!.timestamp.compareTo(a.lastMessage!.timestamp);
      });
      
      if (!mounted || _disposed) return;
      
      setState(() {
        _chats = chats;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted || _disposed) return;
      
      setState(() {
        _errorMessage = 'Failed to load chats for $mode: ${e.toString()}';
        _isLoading = false;
      });
    }
  }

  Future<void> _openChat(ChatModel chat) async {
    if (chat.participant != null) {
      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ChatScreen(chat: chat, otherUser: chat.participant!),
        ),
      );
      
      // Only refresh if the widget is still mounted and not disposed
      if (mounted && !_disposed) {
        _loadChats();
      }
    }
  }

  void _showSnackBar(String message, {bool isError = false}) {
    if (mounted && !_disposed && context.mounted) {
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
              color: isError 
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

  Widget _buildModernLoadingWidget() {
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
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF00ffff).withOpacity(0.1),
              blurRadius: 20,
              spreadRadius: 0,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 60,
              height: 60,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF00ffff),
                    const Color(0xFF00ffff).withOpacity(0.6),
                  ],
                ),
                borderRadius: BorderRadius.circular(30),
              ),
              child: const CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF111418)),
                strokeWidth: 3,
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'Loading Conversations...',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontSize: 18,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Please wait while we fetch your chats',
              style: TextStyle(
                color: Color(0xFF9CABBA),
                fontSize: 14,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        title: Row(
          children: [
            const Expanded(
              child: Text(
                'Messages',
                style: TextStyle(
                  color: Color(0xFF00ffff),
                  fontSize: 24,
                  fontWeight: FontWeight.w600,
                  shadows: [
                    Shadow(
                      color: Color(0xFF00ffff),
                      blurRadius: 10,
                    ),
                  ],
                ),
              ),
            ),
            if (_currentMode == 'ninja') ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: const Color(0xFF00ffff).withOpacity(0.2),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.masks, color: Color(0xFF00ffff), size: 16),
                    SizedBox(width: 4),
                    Text(
                      'NINJA',
                      style: TextStyle(
                        color: Color(0xFF00ffff),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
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
              Icons.arrow_back_ios_new,
              color: Color(0xFF00ffff),
              size: 18,
            ),
          ),
          onPressed: () {
            // Check if we can pop, otherwise navigate to main app
            if (Navigator.canPop(context)) {
              Navigator.pop(context);
            } else {
              // Navigate to main app home screen
              Navigator.pushReplacementNamed(context, '/main-app', arguments: 0);
            }
          },
        ),
        actions: [
          if (_currentMode == 'ninja')
            IconButton(
              icon: const Icon(Icons.notifications, color: Color(0xFF00ffff)),
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => const NinjaRequestsScreen(),
                ),
              ),
              tooltip: 'Ninja Requests',
            ),
          if (_currentMode == 'ninja')
            IconButton(
              icon: const Icon(Icons.switch_account, color: Color(0xFF00ffff)),
              onPressed: () {
                // Quick switch out of ninja mode
                Navigator.pushReplacementNamed(context, '/main-app', arguments: 5); // Profile tab to change mode
              },
              tooltip: 'Switch Mode',
            ),
          IconButton(
            icon: const Icon(Icons.bug_report, color: Color(0xFF00ffff)),
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => const ChatDebugScreen(),
              ),
            ),
            tooltip: 'Debug Chat Issues',
          ),
          Container(
            margin: const EdgeInsets.only(right: 16),
            child: IconButton(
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
                  Icons.refresh,
                  color: Color(0xFF00ffff),
                  size: 20,
                ),
              ),
              onPressed: _loadChats,
            ),
          ),
        ],
        flexibleSpace: Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                const Color(0xFF1a1a2e).withOpacity(0.95),
                const Color(0xFF111418).withOpacity(0.95),
              ],
            ),
          ),
        ),
      ),
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFF111418),
              Color(0xFF1a1a2e),
              Color(0xFF111418),
            ],
            stops: [0.0, 0.5, 1.0],
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.only(top: 100), // Account for app bar
          child: Column(
            children: [
              if (_currentMode == 'ninja' && _chats.isEmpty) _buildNinjaModeBanner(),
              Expanded(child: _buildBody()),
            ],
          ),
        ),
      ),
      bottomNavigationBar: widget.showBottomNav ? const UnifiedBottomNavigation(currentIndex: 3) : null,
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return _buildModernLoadingWidget();
    }

    if (_errorMessage != null) {
      return _buildErrorState();
    }

    if (_chats.isEmpty) {
      return _buildModeAwareEmptyState();
    }

    return RefreshIndicator(
      onRefresh: () async {
        if (mounted && !_disposed) {
          await _loadChats();
        }
      },
      color: const Color(0xFF00ffff),
      backgroundColor: const Color(0xFF1a1a2e),
      child: ListView.builder(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: _chats.length,
        itemBuilder: (context, index) {
          final chat = _chats[index];
          return _buildModernChatTile(chat, index);
        },
      ),
    );
  }

  Widget _buildModernChatTile(ChatModel chat, int index) {
    final participant = chat.participant;
    if (participant == null) return const SizedBox.shrink();

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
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
          color: chat.unreadCount > 0 
              ? const Color(0xFF00ffff).withOpacity(0.5)
              : const Color(0xFF00ffff).withOpacity(0.2),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: chat.unreadCount > 0
                ? const Color(0xFF00ffff).withOpacity(0.15)
                : const Color(0xFF00ffff).withOpacity(0.05),
            blurRadius: 15,
            spreadRadius: 0,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(16),
        clipBehavior: Clip.antiAlias,
        child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
        leading: Stack(
          children: [
            Container(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: participant.isOnline 
                      ? const Color(0xFF00ffff)
                      : const Color(0xFF9CABBA).withOpacity(0.3),
                  width: 2,
                ),
                boxShadow: [
                  if (participant.isOnline)
                    BoxShadow(
                      color: const Color(0xFF00ffff).withOpacity(0.3),
                      blurRadius: 8,
                      spreadRadius: 1,
                    ),
                ],
              ),
              child: CircleAvatar(
                radius: 28,
                backgroundColor: const Color(0xFF1a1a2e),
                child: participant.profilePictures.isNotEmpty
                    ? ClipOval(
                        child: SafeNetworkImage(
                          imageUrl: participant.profilePictures.first,
                          width: 56,
                          height: 56,
                          fit: BoxFit.cover,
                        ),
                      )
                    : const Icon(
                        Icons.person,
                        color: Color(0xFF00ffff),
                        size: 28,
                      ),
              ),
            ),
            if (participant.isOnline)
              Positioned(
                bottom: 2,
                right: 2,
                child: Container(
                  width: 14,
                  height: 14,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        Colors.green,
                        // ignore: deprecated_member_use
Colors.green.withOpacity(0.8),
                      ],
                    ),
                    shape: BoxShape.circle,
                    border: Border.all(color: const Color(0xFF111418), width: 2),
                    boxShadow: [
                      BoxShadow(
                        color: // ignore: deprecated_member_use
Colors.green.withOpacity(0.5),
                        blurRadius: 4,
                        spreadRadius: 1,
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
        title: Text(
          participant.name,
          style: TextStyle(
            fontWeight: chat.unreadCount > 0 ? FontWeight.w700 : FontWeight.w500,
            color: const Color(0xFFFFFFFF),
            fontSize: 16,
          ),
        ),
        subtitle: chat.lastMessage != null
            ? Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  '${chat.lastMessage!.sender?.name ?? 'Someone'}: ${chat.lastMessage!.content}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: chat.unreadCount > 0
                        ? const Color(0xFF9CABBA)
                        : const Color(0xFF9CABBA).withOpacity(0.7),
                    fontWeight: chat.unreadCount > 0 ? FontWeight.w500 : FontWeight.w400,
                    fontSize: 14,
                  ),
                ),
              )
            : const Padding(
                padding: EdgeInsets.only(top: 4),
                child: Text(
                  'Start a conversation',
                  style: TextStyle(
                    color: Color(0xFF9CABBA),
                    fontStyle: FontStyle.italic,
                    fontSize: 14,
                  ),
                ),
              ),
        trailing: SizedBox(
          width: 80,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.end,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (chat.lastMessage != null)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: chat.unreadCount > 0
                        ? const Color(0xFF00ffff).withOpacity(0.1)
                        : Colors.transparent,
                    borderRadius: BorderRadius.circular(6),
                    border: chat.unreadCount > 0
                        ? Border.all(
                            color: const Color(0xFF00ffff).withOpacity(0.3),
                            width: 1,
                          )
                        : null,
                  ),
                  child: Text(
                    _formatChatTime(chat.lastMessage!.timestamp),
                    style: TextStyle(
                      fontSize: 11,
                      color: chat.unreadCount > 0
                          ? const Color(0xFF00ffff)
                          : const Color(0xFF9CABBA),
                      fontWeight: chat.unreadCount > 0 ? FontWeight.w600 : FontWeight.w400,
                    ),
                  ),
                ),
              if (chat.unreadCount > 0) ...[
                const SizedBox(height: 4),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        const Color(0xFF00ffff),
                        const Color(0xFF00ffff).withOpacity(0.8),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(10),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF00ffff).withOpacity(0.3),
                        blurRadius: 6,
                        spreadRadius: 0,
                        offset: const Offset(0, 1),
                      ),
                    ],
                  ),
                  child: Text(
                    chat.unreadCount > 99 ? '99+' : chat.unreadCount.toString(),
                    style: const TextStyle(
                      color: Color(0xFF111418),
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        onTap: () => _openChat(chat),
          onLongPress: () => _showModernChatOptions(chat),
        ),
      ),
    );
  }

  Widget _buildNinjaModeBanner() {
    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.8),
            const Color(0xFF111418).withOpacity(0.8),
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
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFF00ffff).withOpacity(0.2),
              borderRadius: BorderRadius.circular(8),
            ),
            child: const Icon(
              Icons.masks,
              color: Color(0xFF00ffff),
              size: 24,
            ),
          ),
          const SizedBox(width: 12),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Ninja Mode Active 🥷',
                  style: TextStyle(
                    color: Color(0xFF00ffff),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                SizedBox(height: 4),
                Text(
                  'Anonymous conversations only. Send secret messages to start ninja chats!',
                  style: TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModeAwareEmptyState() {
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
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF00ffff).withOpacity(0.1),
              blurRadius: 20,
              spreadRadius: 0,
              offset: const Offset(0, 4),
            ),
          ],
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
                border: Border.all(
                  color: const Color(0xFF00ffff).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Icon(
                Icons.chat_bubble_outline,
                size: 60,
                color: Color(0xFF00ffff),
              ),
            ),
            const SizedBox(height: 24),
            Text(
              _currentMode == 'ninja' 
                  ? 'No ninja conversations yet 🥷'
                  : 'No conversations yet',
              style: const TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.w600,
                color: Color(0xFF00ffff),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              _currentMode == 'ninja'
                  ? 'You\'re in Ninja Mode! 🥷\n\nTo start ninja conversations:\n\n• Send secret messages anonymously\n• Receive secret messages from matches\n• Messages stay anonymous until revealed\n\nSwitch to other modes to see regular chats!'
                  : 'To start chatting, you need to:\n\n• Match with other users in Discovery\n• Send or receive messages\n• Make sure you\'re in the right mode\n\nOnce you match and message, chats will appear here!',
              style: const TextStyle(
                fontSize: 16,
                color: Color(0xFF9CABBA),
                height: 1.4,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF00ffff),
                    const Color(0xFF00ffff).withOpacity(0.8),
                  ],
                ),
                borderRadius: BorderRadius.circular(16),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                    blurRadius: 15,
                    spreadRadius: 0,
                    offset: const Offset(0, 6),
                  ),
                ],
              ),
              child: ElevatedButton(
                onPressed: () {
                  if (_currentMode == 'ninja') {
                    // In ninja mode, go to matches to send secret messages
                    Navigator.pushReplacementNamed(context, '/main-app', arguments: 2); // Matches tab index
                  } else {
                    // In other modes, go to discovery to start matching
                    Navigator.pushReplacementNamed(context, '/main-app', arguments: 1); // Discovery tab index
                  }
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  foregroundColor: const Color(0xFF111418),
                  elevation: 0,
                  padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(_currentMode == 'ninja' ? Icons.masks : Icons.explore, size: 20),
                    const SizedBox(width: 8),
                    Text(
                      _currentMode == 'ninja' ? 'Send Secret Messages' : 'Find Matches',
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorState() {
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
            color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.1),
              blurRadius: 20,
              spreadRadius: 0,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.1),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Icon(
                Icons.error_outline,
                size: 48,
                color: Colors.red,
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'Failed to load chats',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w600,
                color: Color(0xFFFFFFFF),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              _errorMessage!,
              style: const TextStyle(
                fontSize: 14,
                color: Color(0xFF9CABBA),
                height: 1.4,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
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
                    blurRadius: 12,
                    spreadRadius: 0,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: ElevatedButton(
                onPressed: _loadChats,
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  foregroundColor: const Color(0xFF111418),
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: const Text(
                  'Try Again',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                TextButton(
                  onPressed: () => Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const ChatDebugScreen(),
                    ),
                  ),
                  child: const Text(
                    'Debug Chat Issues',
                    style: TextStyle(
                      color: Color(0xFF00ffff),
                      fontSize: 14,
                    ),
                  ),
                ),
                TextButton(
                  onPressed: _loadTestChats,
                  child: const Text(
                    'Load Test Data',
                    style: TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 14,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  String _formatChatTime(DateTime timestamp) {
    final now = DateTime.now();
    final difference = now.difference(timestamp);

    if (difference.inDays > 0) {
      if (difference.inDays == 1) {
        return 'Yesterday';
      } else if (difference.inDays < 7) {
        return '${difference.inDays}d ago';
      } else {
        return '${timestamp.day}/${timestamp.month}';
      }
    } else if (difference.inHours > 0) {
      return '${difference.inHours}h ago';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes}m ago';
    } else {
      return 'Now';
    }
  }

  void _showModernChatOptions(ChatModel chat) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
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
              Padding(
                padding: const EdgeInsets.all(20),
                child: Text(
                  'Chat Options',
                  style: const TextStyle(
                    color: Color(0xFF00ffff),
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              _buildModernOptionTile(
                icon: Icons.delete,
                title: 'Delete Chat',
                subtitle: 'Remove this conversation',
                color: Colors.red,
                onTap: () {
                  Navigator.pop(context);
                  _showDeleteConfirmation(chat);
                },
              ),
              _buildModernOptionTile(
                icon: Icons.block,
                title: 'Block User',
                subtitle: 'Block and remove this user',
                color: Colors.orange,
                onTap: () {
                  Navigator.pop(context);
                  _showBlockConfirmation(chat);
                },
              ),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildModernOptionTile({
    required IconData icon,
    required String title,
    required String subtitle,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 20, vertical: 6),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            color.withOpacity(0.1),
            color.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: color.withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(12),
        clipBehavior: Clip.antiAlias,
        child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: color.withOpacity(0.2),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(icon, color: color, size: 20),
        ),
        title: Text(
          title,
          style: TextStyle(
            color: color,
            fontWeight: FontWeight.w600,
            fontSize: 16,
          ),
        ),
        subtitle: Text(
          subtitle,
          style: TextStyle(
            color: color.withOpacity(0.7),
            fontSize: 14,
          ),
        ),
          onTap: onTap,
        ),
      ),
    );
  }

  void _showDeleteConfirmation(ChatModel chat) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF1a1a2e),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
        ),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.2),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Icon(Icons.delete, color: Colors.red, size: 24),
            ),
            const SizedBox(width: 12),
            const Text(
              'Delete Chat',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
        content: Text(
          'Are you sure you want to delete this conversation with ${chat.participant?.name}? This action cannot be undone.',
          style: const TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 16,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'Cancel',
              style: TextStyle(
                color: Color(0xFF9CABBA),
              ),
            ),
          ),
          Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [
                  Colors.red,
                  // ignore: deprecated_member_use
Colors.red.withOpacity(0.8),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: ElevatedButton(
              onPressed: () async {
                Navigator.pop(context);
                await _deleteChat(chat);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.transparent,
                foregroundColor: Colors.white,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                'Delete',
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _deleteChat(ChatModel chat) async {
    try {
      _showSnackBar('Deleting chat...');
      final response = await _chatService.deleteChat(chat.id);

      if (!mounted || _disposed) return;

      if (response['success'] == true) {
        setState(() {
          _chats.removeWhere((c) => c.id == chat.id);
        });
        _showSnackBar('Chat deleted successfully');
      } else {
        _showSnackBar(
          'Failed to delete chat: ${response['message'] ?? 'Unknown error'}',
        );
      }
    } catch (e) {
      if (mounted && !_disposed) {
        _showSnackBar('Error deleting chat: ${e.toString()}');
      }
    }
  }

  void _showBlockConfirmation(ChatModel chat) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF1a1a2e),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
        ),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.2),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Icon(Icons.block, color: Colors.orange, size: 24),
            ),
            const SizedBox(width: 12),
            const Text(
              'Block User',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
        content: Text(
          'Are you sure you want to block ${chat.participant?.name}? This will remove them from your matches and conversations.',
          style: const TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 16,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'Cancel',
              style: TextStyle(
                color: Color(0xFF9CABBA),
              ),
            ),
          ),
          Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [
                  Colors.orange,
                  // ignore: deprecated_member_use
Colors.orange.withOpacity(0.8),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: ElevatedButton(
              onPressed: () async {
                Navigator.pop(context);
                await _blockUser(chat);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.transparent,
                foregroundColor: Colors.white,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                'Block',
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _blockUser(ChatModel chat) async {
    if (chat.participant == null) {
      if (mounted && !_disposed) {
        _showSnackBar('Cannot block user: participant information missing');
      }
      return;
    }

    try {
      _showSnackBar('Blocking user...');

      // Call the API to block the user
      final response = await ApiService().post(
        '/api/users/block/${chat.participant!.id}',
        {},
        headers: await _chatService.getAuthHeaders(),
      );

      if (!mounted || _disposed) return;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        // Remove the chat from the list
        setState(() {
          _chats.removeWhere((c) => c.id == chat.id);
        });
        _showSnackBar('User blocked successfully');
      } else {
        _showSnackBar('Failed to block user');
      }
    } catch (e) {
      if (mounted && !_disposed) {
        _showSnackBar('Error blocking user: ${e.toString()}');
      }
    }
  }
}
