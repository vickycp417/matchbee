import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../shared/models/user_model.dart';
import '../../../../shared/models/match_model.dart';
import '../../../../shared/models/chat_model.dart';
import '../../data/services/matching_api_service.dart';
import '../../../chat/data/services/chat_api_service.dart';
import '../../../../core/theme/theme_manager.dart';
import '../../../../shared/widgets/loading_widget.dart';
import '../../../chat/presentation/screens/chat_screen.dart';

class MatchesScreen extends StatefulWidget {
  const MatchesScreen({super.key});

  @override
  State<MatchesScreen> createState() => _MatchesScreenState();
}

class _MatchesScreenState extends State<MatchesScreen> {
  List<MatchModel> _matches = [];
  bool _isLoading = true;
  String? _errorMessage;
  final MatchingApiService _matchingService = MatchingApiService();
  final ChatApiService _chatService = ChatApiService();

  @override
  void initState() {
    super.initState();
    _loadMatches();
  }

  Future<void> _loadMatches() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await _matchingService.getMatches();
      final matches =
          (response['matches'] as List?)
              ?.map((match) => MatchModel.fromJson(match))
              .toList() ??
          [];
      setState(() {
        _matches = matches;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to load matches: ${e.toString()}';
        _isLoading = false;
      });
    }
  }

  Future<void> _openChat(MatchModel match) async {
    try {
      final response = await _chatService.getChatRoom(match.matchId);

      // Debug the response structure
      print('Chat room response: $response');

      if (response.containsKey('chat') && response['chat'] != null && mounted) {
        // Make sure we're getting a Map for the chat data
        if (response['chat'] is Map<String, dynamic>) {
          final chat = ChatModel.fromJson(
            response['chat'] as Map<String, dynamic>,
          );
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => ChatScreen(chat: chat, otherUser: match.user),
            ),
          );
        } else {
          _showSnackBar('Invalid chat data format');
          print('Invalid chat data format: ${response['chat'].runtimeType}');
        }
      } else {
        _showSnackBar('Failed to open chat: No chat data found');
      }
    } catch (e) {
      _showSnackBar('Error opening chat: ${e.toString()}');
      print('Chat error details: $e');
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
        title: const Text('Your Matches'),
        backgroundColor: themeManager.primaryColor,
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadMatches),
        ],
      ),
      body: _buildBody(themeManager),
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Loading your matches...');
    }

    if (_errorMessage != null) {
      return _buildErrorState(themeManager);
    }

    if (_matches.isEmpty) {
      return _buildEmptyState(themeManager);
    }

    return RefreshIndicator(
      onRefresh: _loadMatches,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _matches.length,
        itemBuilder: (context, index) {
          final match = _matches[index];
          return _buildMatchCard(match, themeManager);
        },
      ),
    );
  }

  Widget _buildMatchCard(MatchModel match, ThemeManager themeManager) {
    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      elevation: 4,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            // Profile Picture
            CircleAvatar(
              radius: 30,
              backgroundImage:
                  match.user.profilePictures.isNotEmpty
                      ? NetworkImage(match.user.profilePictures.first)
                      : null,
              child:
                  match.user.profilePictures.isEmpty
                      ? const Icon(Icons.person, size: 30)
                      : null,
            ),
            const SizedBox(width: 16),

            // User Info
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${match.user.name}, ${match.user.age}',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: themeManager.textColor,
                    ),
                  ),
                  const SizedBox(height: 4),
                  if (match.user.bio != null) ...[
                    Text(
                      match.user.bio!,
                      style: TextStyle(
                        fontSize: 14,
                        color: themeManager.textColor.withAlpha(
                          179,
                        ), // 0.7 * 255 = 179
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 4),
                  ],
                  Text(
                    'Matched ${_formatMatchDate(match.matchedAt)}',
                    style: TextStyle(
                      fontSize: 12,
                      color: themeManager.primaryColor,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),

            // Action Buttons
            Column(
              children: [
                IconButton(
                  onPressed: () => _openChat(match),
                  icon: Icon(
                    Icons.chat_bubble,
                    color: themeManager.primaryColor,
                  ),
                  tooltip: 'Start Chat',
                ),
                IconButton(
                  onPressed: () => _viewProfile(match.user),
                  icon: Icon(
                    Icons.person,
                    color: themeManager.textColor.withAlpha(
                      153,
                    ), // 0.6 * 255 = 153
                  ),
                  tooltip: 'View Profile',
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.favorite_border,
            size: 80,
            color: themeManager.textColor.withAlpha(77), // 0.3 * 255 = 77
          ),
          const SizedBox(height: 16),
          Text(
            'No matches yet',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor.withAlpha(179), // 0.7 * 255 = 179
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Keep swiping to find your perfect match!',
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
              'Start Swiping',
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
            'Oops! Something went wrong',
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
            onPressed: _loadMatches,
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

  String _formatMatchDate(DateTime date) {
    final now = DateTime.now();
    final difference = now.difference(date);

    if (difference.inDays > 0) {
      return '${difference.inDays} day${difference.inDays == 1 ? '' : 's'} ago';
    } else if (difference.inHours > 0) {
      return '${difference.inHours} hour${difference.inHours == 1 ? '' : 's'} ago';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes} minute${difference.inMinutes == 1 ? '' : 's'} ago';
    } else {
      return 'Just now';
    }
  }

  void _viewProfile(UserModel user) {
    // TODO: Navigate to user profile view screen
    _showSnackBar('Profile view coming soon!');
  }
}
