import 'package:flutter/material.dart';
import 'package:matchgpt/core/services/chat/chat_api_service.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/shared/widgets/common/safe_network_image.dart';

class NinjaRequestsScreen extends StatefulWidget {
  const NinjaRequestsScreen({super.key});

  @override
  State<NinjaRequestsScreen> createState() => _NinjaRequestsScreenState();
}

class _NinjaRequestsScreenState extends State<NinjaRequestsScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final ChatApiService _chatService = ChatApiService();

  List<NinjaChatRequest> _receivedChatRequests = [];
  List<NinjaChatRequest> _sentChatRequests = [];
  List<UserProfileReveal> _receivedRevealRequests = [];
  List<UserProfileReveal> _sentRevealRequests = [];

  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _loadRequests();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadRequests() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      print('🔄 Loading ninja requests...');

      // Load chat requests
      final receivedChatResponse = await _chatService.getChatRequests(
        type: 'received',
      );
      final sentChatResponse = await _chatService.getChatRequests(type: 'sent');

      // Load profile reveal requests
      final receivedRevealResponse = await _chatService
          .getProfileRevealRequests(type: 'received');
      final sentRevealResponse = await _chatService.getProfileRevealRequests(
        type: 'sent',
      );

      print('📥 Received chat response: $receivedChatResponse');
      print('📤 Sent chat response: $sentChatResponse');
      print('👁️ Received reveal response: $receivedRevealResponse');
      print('👁️ Sent reveal response: $sentRevealResponse');

      if (mounted) {
        setState(() {
          // Reset lists
          _receivedChatRequests = [];
          _sentChatRequests = [];
          _receivedRevealRequests = [];
          _sentRevealRequests = [];

          // Handle chat requests - check for nested data structure
          if (receivedChatResponse['error'] != true &&
              receivedChatResponse['success'] != false) {
            final chatData =
                receivedChatResponse['data'] ?? receivedChatResponse;
            if (chatData['requests'] != null) {
              try {
                _receivedChatRequests =
                    (chatData['requests'] as List)
                        .map((req) => NinjaChatRequest.fromJson(req))
                        .toList();
                print(
                  '✅ Loaded ${_receivedChatRequests.length} received chat requests',
                );
              } catch (e) {
                print('❌ Error parsing received chat requests: $e');
              }
            }
          }

          if (sentChatResponse['error'] != true &&
              sentChatResponse['success'] != false) {
            final chatData = sentChatResponse['data'] ?? sentChatResponse;
            if (chatData['requests'] != null) {
              try {
                _sentChatRequests =
                    (chatData['requests'] as List)
                        .map((req) => NinjaChatRequest.fromJson(req))
                        .toList();
                print(
                  '✅ Loaded ${_sentChatRequests.length} sent chat requests',
                );
              } catch (e) {
                print('❌ Error parsing sent chat requests: $e');
              }
            }
          }

          // Handle profile reveal requests - check for nested data structure
          if (receivedRevealResponse['error'] != true &&
              receivedRevealResponse['success'] != false) {
            final revealData =
                receivedRevealResponse['data'] ?? receivedRevealResponse;
            if (revealData['requests'] != null) {
              try {
                _receivedRevealRequests =
                    (revealData['requests'] as List)
                        .map((req) => UserProfileReveal.fromJson(req))
                        .toList();
                print(
                  '✅ Loaded ${_receivedRevealRequests.length} received reveal requests',
                );
              } catch (e) {
                print('❌ Error parsing received reveal requests: $e');
              }
            }
          }

          if (sentRevealResponse['error'] != true &&
              sentRevealResponse['success'] != false) {
            final revealData = sentRevealResponse['data'] ?? sentRevealResponse;
            if (revealData['requests'] != null) {
              try {
                _sentRevealRequests =
                    (revealData['requests'] as List)
                        .map((req) => UserProfileReveal.fromJson(req))
                        .toList();
                print(
                  '✅ Loaded ${_sentRevealRequests.length} sent reveal requests',
                );
              } catch (e) {
                print('❌ Error parsing sent reveal requests: $e');
              }
            }
          }

          _isLoading = false;
        });
      }
    } catch (e) {
      print('💥 Exception loading requests: $e');
      if (mounted) {
        setState(() {
          _error = 'Failed to load requests: ${e.toString()}';
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _respondToChatRequest(
    NinjaChatRequest request,
    String response,
  ) async {
    try {
      print('🔄 Responding to chat request ${request.id} with $response');
      final result = await _chatService.respondToChatRequest(
        request.id,
        response,
      );
      print('📥 Chat response result: $result');

      // Check for success in nested data structure
      final success =
          result['success'] == true ||
          (result['data'] != null && result['data']['success'] == true);

      if (result['error'] != true && success) {
        _showSnackBar('Chat request ${response}ed successfully');
        await _loadRequests(); // Refresh the list
      } else {
        final errorMessage =
            result['message'] ?? result['data']?['message'] ?? 'Unknown error';
        _showSnackBar(
          'Failed to respond to chat request: $errorMessage',
          isError: true,
        );
      }
    } catch (e) {
      print('💥 Exception responding to chat request: $e');
      _showSnackBar('Error responding to chat request: $e', isError: true);
    }
  }

  Future<void> _respondToProfileReveal(
    UserProfileReveal request,
    String response,
  ) async {
    try {
      print('🔄 Responding to profile reveal ${request.id} with $response');
      final result = await _chatService.respondToProfileReveal(
        request.id,
        response,
      );
      print('📥 Reveal response result: $result');

      // Check for success in nested data structure
      final success =
          result['success'] == true ||
          (result['data'] != null && result['data']['success'] == true);

      if (result['error'] != true && success) {
        _showSnackBar('Profile reveal ${response}ed successfully');
        await _loadRequests(); // Refresh the list
      } else {
        final errorMessage =
            result['message'] ?? result['data']?['message'] ?? 'Unknown error';
        _showSnackBar(
          'Failed to respond to profile reveal: $errorMessage',
          isError: true,
        );
      }
    } catch (e) {
      print('💥 Exception responding to profile reveal: $e');
      _showSnackBar('Error responding to profile reveal: $e', isError: true);
    }
  }

  void _showSnackBar(String message, {bool isError = false}) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: isError ? Colors.red : Colors.green,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      appBar: AppBar(
        title: const Text(
          'Ninja Requests',
          style: TextStyle(
            color: Color(0xFF00ffff),
            fontSize: 24,
            fontWeight: FontWeight.w600,
          ),
        ),
        backgroundColor: const Color(0xFF1a1a2e),
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Color(0xFF00ffff)),
          onPressed: () {
            if (Navigator.canPop(context)) {
              Navigator.pop(context);
            } else {
              Navigator.pushReplacementNamed(
                context,
                '/main-app',
                arguments: 3,
              );
            }
          },
        ),
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: const Color(0xFF00ffff),
          labelColor: const Color(0xFF00ffff),
          unselectedLabelColor: const Color(0xFF9CABBA),
          tabs: const [Tab(text: 'Received'), Tab(text: 'Sent')],
        ),
      ),
      body:
          _isLoading
              ? const Center(
                child: CircularProgressIndicator(
                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
                ),
              )
              : _error != null
              ? _buildErrorState()
              : TabBarView(
                controller: _tabController,
                children: [_buildReceivedTab(), _buildSentTab()],
              ),
    );
  }

  Widget _buildErrorState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, color: Colors.red, size: 64),
            const SizedBox(height: 16),
            const Text(
              'Failed to load requests',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              _error!,
              style: const TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _loadRequests,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF00ffff),
                foregroundColor: Colors.black,
              ),
              child: const Text('Retry'),
            ),
            const SizedBox(height: 12),
            TextButton(
              onPressed: () {
                if (Navigator.canPop(context)) {
                  Navigator.pop(context);
                } else {
                  Navigator.pushReplacementNamed(
                    context,
                    '/main-app',
                    arguments: 3,
                  );
                }
              },
              child: const Text(
                'Go Back',
                style: TextStyle(color: Color(0xFF9CABBA)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildReceivedTab() {
    final totalReceived =
        _receivedChatRequests.length + _receivedRevealRequests.length;

    if (totalReceived == 0) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.inbox, color: Color(0xFF9CABBA), size: 64),
            SizedBox(height: 16),
            Text(
              'No received requests',
              style: TextStyle(color: Color(0xFF9CABBA), fontSize: 18),
            ),
            SizedBox(height: 8),
            Text(
              'When someone sends you a chat request or\nwants to reveal profiles, they\'ll appear here',
              style: TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadRequests,
      color: const Color(0xFF00ffff),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_receivedChatRequests.isNotEmpty) ...[
            const Text(
              'Chat Requests',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontSize: 18,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            ..._receivedChatRequests.map(
              (request) => _buildChatRequestTile(request, isReceived: true),
            ),
            const SizedBox(height: 24),
          ],
          if (_receivedRevealRequests.isNotEmpty) ...[
            const Text(
              'Profile Reveal Requests',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontSize: 18,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            ..._receivedRevealRequests.map(
              (request) => _buildRevealRequestTile(request, isReceived: true),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSentTab() {
    final totalSent = _sentChatRequests.length + _sentRevealRequests.length;

    if (totalSent == 0) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.send, color: Color(0xFF9CABBA), size: 64),
            SizedBox(height: 16),
            Text(
              'No sent requests',
              style: TextStyle(color: Color(0xFF9CABBA), fontSize: 18),
            ),
            SizedBox(height: 8),
            Text(
              'Your sent chat requests and profile\nreveal requests will appear here',
              style: TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadRequests,
      color: const Color(0xFF00ffff),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_sentChatRequests.isNotEmpty) ...[
            const Text(
              'Chat Requests',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontSize: 18,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            ..._sentChatRequests.map(
              (request) => _buildChatRequestTile(request, isReceived: false),
            ),
            const SizedBox(height: 24),
          ],
          if (_sentRevealRequests.isNotEmpty) ...[
            const Text(
              'Profile Reveal Requests',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontSize: 18,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            ..._sentRevealRequests.map(
              (request) => _buildRevealRequestTile(request, isReceived: false),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildChatRequestTile(
    NinjaChatRequest request, {
    required bool isReceived,
  }) {
    // For received requests, show the sender (fromUser), for sent requests show the recipient (toUser)
    final user =
        isReceived
            ? (request.fromUser ?? request.toUser)
            : (request.toUser ?? request.fromUser);
    final statusColor =
        request.isPending
            ? Colors.orange
            : request.isAccepted
            ? Colors.green
            : Colors.red;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withValues(alpha: 0.3),
            const Color(0xFF111418).withValues(alpha: 0.3),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: statusColor.withValues(alpha: 0.3), width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: const Color(0xFF1a1a2e),
                child:
                    user?.profilePictures.isNotEmpty == true
                        ? ClipOval(
                          child: SafeNetworkImage(
                            imageUrl: user!.profilePictures.first,
                            width: 40,
                            height: 40,
                            fit: BoxFit.cover,
                          ),
                        )
                        : const Icon(Icons.person, color: Color(0xFF00ffff)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user?.modeProfile?['anonymousName'] ?? 'Anonymous User',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    Text(
                      isReceived ? 'Wants to chat' : 'Chat request sent',
                      style: const TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  request.requestStatus.toUpperCase(),
                  style: TextStyle(
                    color: statusColor,
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF1a1a2e).withValues(alpha: 0.5),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              request.firstMessage,
              style: const TextStyle(color: Colors.white, fontSize: 14),
            ),
          ),
          if (isReceived && request.isPending) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    onPressed: () => _respondToChatRequest(request, 'reject'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.red.withValues(alpha: 0.2),
                      foregroundColor: Colors.red,
                    ),
                    child: const Text('Reject'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: () => _respondToChatRequest(request, 'accept'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(
                        0xFF00ffff,
                      ).withValues(alpha: 0.2),
                      foregroundColor: const Color(0xFF00ffff),
                    ),
                    child: const Text('Accept'),
                  ),
                ),
              ],
            ),
          ],
          if (request.isExpired) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: Colors.grey.withValues(alpha: 0.2),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Row(
                children: [
                  Icon(Icons.access_time, color: Colors.grey, size: 16),
                  SizedBox(width: 8),
                  Text(
                    'Request expired',
                    style: TextStyle(color: Colors.grey, fontSize: 12),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildRevealRequestTile(
    UserProfileReveal request, {
    required bool isReceived,
  }) {
    // For received requests, show the requester, for sent requests show the other user
    final user =
        isReceived
            ? (request.requestedByUser ??
                request.userAInfo ??
                request.userBInfo)
            : (request.userAInfo ??
                request.userBInfo ??
                request.requestedByUser);
    final statusColor =
        request.isPending
            ? Colors.orange
            : request.isRevealed
            ? Colors.green
            : Colors.red;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withValues(alpha: 0.3),
            const Color(0xFF111418).withValues(alpha: 0.3),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: statusColor.withValues(alpha: 0.3), width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: const Color(0xFF1a1a2e),
                child:
                    user?.profilePictures.isNotEmpty == true
                        ? ClipOval(
                          child: SafeNetworkImage(
                            imageUrl: user!.profilePictures.first,
                            width: 40,
                            height: 40,
                            fit: BoxFit.cover,
                          ),
                        )
                        : const Icon(Icons.person, color: Color(0xFF00ffff)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user?.modeProfile?['anonymousName'] ?? 'Anonymous User',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    Text(
                      isReceived
                          ? 'Wants to reveal profiles'
                          : 'Profile reveal sent',
                      style: const TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  request.revealStatus.toUpperCase(),
                  style: TextStyle(
                    color: statusColor,
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF1a1a2e).withValues(alpha: 0.5),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.visibility,
                  color: Color(0xFF00ffff),
                  size: 16,
                ),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Wants to see each other\'s full profiles and real identities',
                    style: TextStyle(color: Colors.white, fontSize: 14),
                  ),
                ),
              ],
            ),
          ),
          if (isReceived && request.isPending) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    onPressed: () => _respondToProfileReveal(request, 'reject'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.red.withValues(alpha: 0.2),
                      foregroundColor: Colors.red,
                    ),
                    child: const Text('Reject'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: () => _respondToProfileReveal(request, 'accept'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(
                        0xFF00ffff,
                      ).withValues(alpha: 0.2),
                      foregroundColor: const Color(0xFF00ffff),
                    ),
                    child: const Text('Accept'),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
