import 'package:flutter/material.dart';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/core/services/chat/chat_api_service.dart';

class ChatDebugScreen extends StatefulWidget {
  const ChatDebugScreen({super.key});

  @override
  State<ChatDebugScreen> createState() => _ChatDebugScreenState();
}

class _ChatDebugScreenState extends State<ChatDebugScreen> {
  final ChatApiService _chatService = ChatApiService();
  String _debugText = 'Starting debug...';
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _runDebugTests();
  }

  Future<void> _runDebugTests() async {
    setState(() {
      _isLoading = true;
      _debugText = 'Running debug tests...\n';
    });

    try {
      // Test 1: Check authentication
      await _addDebugLine('🔑 Testing authentication...');
      final token = await TokenManager().getValidToken();
      await _addDebugLine('Token: ${token != null ? '${token.substring(0, 20)}...' : 'null'}');

      if (token == null) {
        await _addDebugLine('❌ No valid token - stopping tests');
        return;
      }

      // Test 2: Test basic API connectivity
      await _addDebugLine('\n🌐 Testing API connectivity...');
      try {
        final headers = await _chatService.getAuthHeaders();
        final response = await ApiService().get(
          '/api/users/me',
          headers: headers,
        );
        await _addDebugLine('API connectivity: ${response.statusCode}');
        if (response.statusCode == 200) {
          await _addDebugLine('✅ API connection successful');
        } else {
          await _addDebugLine('❌ API connection failed: ${response.statusCode}');
          await _addDebugLine('Response: ${response.body}');
        }
      } catch (e) {
        await _addDebugLine('❌ API connectivity error: $e');
      }

      // Test 3: Test mode service
      await _addDebugLine('\n📋 Testing mode service...');
      try {
        final modeService = ModeService();
        final userModes = await modeService.getUserModes();
        await _addDebugLine('User modes: $userModes');
        final currentMode = userModes?['currentActiveMode'] ?? 'swipeSizzle';
        await _addDebugLine('Current active mode: $currentMode');
      } catch (e) {
        await _addDebugLine('❌ Mode service error: $e');
      }

      // Test 4: Test chat API without mode
      await _addDebugLine('\n💬 Testing chat API without mode...');
      try {
        final headers = await _chatService.getAuthHeaders();
        final response = await ApiService().get(
          '/api/chats',
          headers: headers,
        );
        await _addDebugLine('Chat API (no mode): ${response.statusCode}');
        await _addDebugLine('Response body: ${response.body}');
      } catch (e) {
        await _addDebugLine('❌ Chat API error: $e');
      }

      // Test 5: Test chat API with mode
      await _addDebugLine('\n💬 Testing chat API with mode...');
      try {
        final headers = await _chatService.getAuthHeaders();
        final response = await ApiService().get(
          '/api/chats?mode=swipeSizzle',
          headers: headers,
        );
        await _addDebugLine('Chat API (with mode): ${response.statusCode}');
        await _addDebugLine('Response body: ${response.body}');
      } catch (e) {
        await _addDebugLine('❌ Chat API with mode error: $e');
      }

      // Test 6: Test getAllChats method
      await _addDebugLine('\n💬 Testing getAllChats method...');
      try {
        final response = await _chatService.getAllChats();
        await _addDebugLine('getAllChats response: $response');
      } catch (e) {
        await _addDebugLine('❌ getAllChats error: $e');
      }

      await _addDebugLine('\n✅ Debug tests completed!');

    } catch (e) {
      await _addDebugLine('❌ Debug test error: $e');
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _addDebugLine(String line) async {
    await Future.delayed(const Duration(milliseconds: 100));
    setState(() {
      _debugText += '$line\n';
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1a1a2e),
        title: const Text(
          'Chat Debug',
          style: TextStyle(color: Color(0xFF00ffff)),
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Color(0xFF00ffff)),
          onPressed: () => Navigator.pop(context),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: Color(0xFF00ffff)),
            onPressed: _isLoading ? null : _runDebugTests,
          ),
        ],
      ),
      body: Container(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            if (_isLoading)
              const LinearProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
              ),
            const SizedBox(height: 16),
            Expanded(
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: const Color(0xFF1a1a2e),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                  ),
                ),
                child: SingleChildScrollView(
                  child: Text(
                    _debugText,
                    style: const TextStyle(
                      color: Colors.white,
                      fontFamily: 'monospace',
                      fontSize: 14,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}