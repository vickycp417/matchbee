import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/features/chat/data/services/chat_api_service.dart';
import 'package:matchgpt/shared/models/chat_model.dart';
import 'package:matchgpt/shared/widgets/loading_widget.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'chat_screen.dart';

class ChatListScreen extends StatefulWidget {
  const ChatListScreen({super.key});

  @override
  State<ChatListScreen> createState() => _ChatListScreenState();
}

class _ChatListScreenState extends State<ChatListScreen> {
  List<ChatModel> _chats = [];
  bool _isLoading = true;
  String? _errorMessage;
  final ChatApiService _chatService = ChatApiService();

  @override
  void initState() {
    super.initState();
    _loadChats();
  }

  Future<void> _loadChats() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await _chatService.getAllChats();
      final chats =
          (response['chats'] as List?)
              ?.map((chat) => ChatModel.fromJson(chat))
              .toList() ??
          [];
      setState(() {
        _chats = chats;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to load chats: ${e.toString()}';
        _isLoading = false;
      });
    }
  }

  Future<void> _openChat(ChatModel chat) async {
    if (chat.participant != null) {
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ChatScreen(chat: chat, otherUser: chat.participant!),
        ),
      ).then((_) => _loadChats()); // Refresh when returning
    }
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
      appBar: AppBar(
        title: const Text('Messages'),
        backgroundColor: themeManager.primaryColor,
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadChats),
        ],
      ),
      body: _buildBody(themeManager),
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Loading your conversations...');
    }

    if (_errorMessage != null) {
      return _buildErrorState(themeManager);
    }

    if (_chats.isEmpty) {
      return _buildEmptyState(themeManager);
    }

    return RefreshIndicator(
      onRefresh: _loadChats,
      child: ListView.builder(
        itemCount: _chats.length,
        itemBuilder: (context, index) {
          final chat = _chats[index];
          return _buildChatTile(chat, themeManager);
        },
      ),
    );
  }

  Widget _buildChatTile(ChatModel chat, ThemeManager themeManager) {
    final participant = chat.participant;
    if (participant == null) return const SizedBox.shrink();

    return Directionality(
      textDirection: TextDirection.ltr,
      child: ListTile(
        leading: Stack(
          children: [
            CircleAvatar(
              radius: 25,
              backgroundImage:
                  participant.profilePictures.isNotEmpty
                      ? NetworkImage(participant.profilePictures.first)
                      : null,
              child:
                  participant.profilePictures.isEmpty
                      ? const Icon(Icons.person)
                      : null,
            ),
            if (participant.isOnline)
              Positioned(
                bottom: 0,
                right: 0,
                child: Container(
                  width: 12,
                  height: 12,
                  decoration: BoxDecoration(
                    color: Colors.green,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 2),
                  ),
                ),
              ),
          ],
        ),
        title: Text(
          participant.name,
          style: TextStyle(
            fontWeight:
                chat.unreadCount > 0 ? FontWeight.bold : FontWeight.normal,
            color: themeManager.textColor,
          ),
          textAlign: TextAlign.left,
        ),
        subtitle:
            chat.lastMessage != null
                ? Text(
                  '${chat.lastMessage!.sender?.name ?? 'Someone'}: ${chat.lastMessage!.content}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.left,
                  style: TextStyle(
                    color: themeManager.textColor.withAlpha(
                      179,
                    ), // 0.7 * 255 = 179
                    fontWeight:
                        chat.unreadCount > 0
                            ? FontWeight.w500
                            : FontWeight.normal,
                  ),
                )
                : Text(
                  'Start a conversation',
                  textAlign: TextAlign.left,
                  style: TextStyle(
                    color: themeManager.textColor.withAlpha(
                      128,
                    ), // 0.5 * 255 = 128
                    fontStyle: FontStyle.italic,
                  ),
                ),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            if (chat.lastMessage != null)
              Text(
                _formatChatTime(chat.lastMessage!.timestamp),
                style: TextStyle(
                  fontSize: 12,
                  color:
                      chat.unreadCount > 0
                          ? themeManager.primaryColor
                          : themeManager.textColor.withAlpha(
                            128,
                          ), // 0.5 * 255 = 128
                  fontWeight:
                      chat.unreadCount > 0
                          ? FontWeight.bold
                          : FontWeight.normal,
                ),
              ),
            if (chat.unreadCount > 0) ...[
              const SizedBox(height: 4),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  chat.unreadCount.toString(),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ],
        ),
        onTap: () => _openChat(chat),
        onLongPress: () => _showChatOptions(chat),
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
            'No conversations yet',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor.withAlpha(179), // 0.7 * 255 = 179
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Start matching to begin conversations!',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withAlpha(128), // 0.5 * 255 = 128
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            onPressed: () => Navigator.pop(context),
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
              padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 12),
            ),
            child: const Text(
              'Find Matches',
              style: TextStyle(color: Colors.white),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.error_outline,
            size: 80,
            color: Colors.red.withAlpha(179), // 0.7 * 255 = 179
          ),
          const SizedBox(height: 16),
          Text(
            'Failed to load chats',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            _errorMessage!,
            style: TextStyle(
              fontSize: 14,
              color: themeManager.textColor.withAlpha(179), // 0.7 * 255 = 179
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            onPressed: _loadChats,
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
            ),
            child: const Text(
              'Try Again',
              style: TextStyle(color: Colors.white),
            ),
          ),
        ],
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

  void _showChatOptions(ChatModel chat) {
    showModalBottomSheet(
      context: context,
      builder:
          (context) => Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.delete, color: Colors.red),
                title: const Text(
                  'Delete Chat',
                  style: TextStyle(color: Colors.red),
                ),
                onTap: () {
                  Navigator.pop(context);
                  _showDeleteConfirmation(chat);
                },
              ),
              ListTile(
                leading: const Icon(Icons.block, color: Colors.orange),
                title: const Text(
                  'Block User',
                  style: TextStyle(color: Colors.orange),
                ),
                onTap: () {
                  Navigator.pop(context);
                  _showBlockConfirmation(chat);
                },
              ),
            ],
          ),
    );
  }

  void _showDeleteConfirmation(ChatModel chat) {
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            title: const Text('Delete Chat'),
            content: Text(
              'Are you sure you want to delete this conversation with ${chat.participant?.name}?',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Cancel'),
              ),
              TextButton(
                onPressed: () async {
                  Navigator.pop(context);
                  await _deleteChat(chat);
                },
                style: TextButton.styleFrom(foregroundColor: Colors.red),
                child: const Text('Delete'),
              ),
            ],
          ),
    );
  }

  Future<void> _deleteChat(ChatModel chat) async {
    try {
      _showSnackBar('Deleting chat...');
      final response = await _chatService.deleteChat(chat.id);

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
      _showSnackBar('Error deleting chat: ${e.toString()}');
    }
  }

  void _showBlockConfirmation(ChatModel chat) {
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            title: const Text('Block User'),
            content: Text(
              'Are you sure you want to block ${chat.participant?.name}?',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Cancel'),
              ),
              TextButton(
                onPressed: () async {
                  Navigator.pop(context);
                  await _blockUser(chat);
                },
                style: TextButton.styleFrom(foregroundColor: Colors.red),
                child: const Text('Block'),
              ),
            ],
          ),
    );
  }

  Future<void> _blockUser(ChatModel chat) async {
    if (chat.participant == null) {
      _showSnackBar('Cannot block user: participant information missing');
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
      _showSnackBar('Error blocking user: ${e.toString()}');
    }
  }
}
