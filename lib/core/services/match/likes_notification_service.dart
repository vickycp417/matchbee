import 'dart:async';
import 'package:flutter/material.dart';
import '../match/likes_api_service.dart';

class LikesNotificationService extends ChangeNotifier {
  static LikesNotificationService? _instance;
  factory LikesNotificationService() {
    if (_instance == null || _instance!._isDisposed) {
      _instance = LikesNotificationService._internal();
      _instance!._resetState();
    }
    return _instance!;
  }
  LikesNotificationService._internal();

  final LikesApiService _likesService = LikesApiService();
  
  int _newLikesCount = 0;
  Timer? _refreshTimer;
  bool _isLoading = false;
  bool _isDisposed = false;

  void _resetState() {
    _newLikesCount = 0;
    _refreshTimer = null;
    _isLoading = false;
    _isDisposed = false;
  }

  int get newLikesCount => _newLikesCount;
  bool get hasNewLikes => _newLikesCount > 0;
  bool get isDisposed => _isDisposed;

  @override
  void notifyListeners() {
    if (!_isDisposed && hasListeners) {
      try {
        super.notifyListeners();
      } catch (e) {
        debugPrint('LikesNotificationService notifyListeners error: $e');
      }
    }
  }

  void startListening() {
    if (_isDisposed) return;
    
    _refreshLikesCount();
    _refreshTimer = Timer.periodic(const Duration(minutes: 2), (timer) {
      if (!_isDisposed) {
        _refreshLikesCount();
      }
    });
  }

  void stopListening() {
    _refreshTimer?.cancel();
    _refreshTimer = null;
  }

  Future<void> _refreshLikesCount() async {
    if (_isLoading || _isDisposed) return;
    
    try {
      _isLoading = true;
      final likesResponse = await _likesService.getUserLikes(page: 1, limit: 50);
      
      if (_isDisposed) return;
      
      // Count unviewed likes
      final newCount = likesResponse.likes.where((like) => !like.isViewed).length;
      
      if (_newLikesCount != newCount && !_isDisposed) {
        _newLikesCount = newCount;
        notifyListeners();
      }
    } catch (e) {
      if (!_isDisposed) {
        debugPrint('Error refreshing likes count: $e');
      }
    } finally {
      _isLoading = false;
    }
  }

  Future<void> refreshLikesCount() async {
    if (!_isDisposed) {
      await _refreshLikesCount();
    }
  }

  void markLikesAsViewed() {
    if (_newLikesCount > 0 && !_isDisposed) {
      _newLikesCount = 0;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    if (_isDisposed) return; // Prevent double disposal
    
    _isDisposed = true;
    stopListening();
    
    // Only dispose if this is truly the final disposal, not a hot reload
    try {
      super.dispose();
    } catch (e) {
      // Ignore disposal errors during hot reload
      debugPrint('LikesNotificationService disposal caught: $e');
    }
  }
}