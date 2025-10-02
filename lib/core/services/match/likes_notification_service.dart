import 'dart:async';
import 'package:flutter/material.dart';
import '../match/likes_api_service.dart';

class LikesNotificationService extends ChangeNotifier {
  static final LikesNotificationService _instance = LikesNotificationService._internal();
  factory LikesNotificationService() => _instance;
  LikesNotificationService._internal();

  final LikesApiService _likesService = LikesApiService();
  
  int _newLikesCount = 0;
  Timer? _refreshTimer;
  bool _isLoading = false;

  int get newLikesCount => _newLikesCount;
  bool get hasNewLikes => _newLikesCount > 0;

  void startListening() {
    _refreshLikesCount();
    _refreshTimer = Timer.periodic(const Duration(minutes: 2), (timer) {
      _refreshLikesCount();
    });
  }

  void stopListening() {
    _refreshTimer?.cancel();
    _refreshTimer = null;
  }

  Future<void> _refreshLikesCount() async {
    if (_isLoading) return;
    
    try {
      _isLoading = true;
      final likesResponse = await _likesService.getUserLikes(page: 1, limit: 50);
      
      // Count unviewed likes
      final newCount = likesResponse.likes.where((like) => !like.isViewed).length;
      
      if (_newLikesCount != newCount) {
        _newLikesCount = newCount;
        notifyListeners();
      }
    } catch (e) {
      debugPrint('Error refreshing likes count: $e');
    } finally {
      _isLoading = false;
    }
  }

  Future<void> refreshLikesCount() async {
    await _refreshLikesCount();
  }

  void markLikesAsViewed() {
    if (_newLikesCount > 0) {
      _newLikesCount = 0;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    stopListening();
    super.dispose();
  }
}