import 'dart:async';
import 'dart:developer' as developer;
import 'package:flutter/foundation.dart';

class BackgroundService {
  static final BackgroundService _instance = BackgroundService._internal();
  factory BackgroundService() => _instance;
  BackgroundService._internal();

  // final List<Completer<void>> _pendingTasks = [];
  // final bool _isProcessing = false;

  /// Executes a task in the background without blocking the UI
  Future<T?> executeInBackground<T>(Future<T> Function() task) async {
    if (kDebugMode) {
      developer.log('Executing background task', name: 'BackgroundService');
    }

    try {
      // Use compute for CPU-intensive tasks or microtask for I/O
      return await Future.microtask(() async {
        return await task();
      });
    } catch (e) {
      developer.log('Background task error: $e', name: 'BackgroundService');
      return null;
    }
  }

  /// Executes multiple tasks concurrently in background
  Future<List<T?>> executeConcurrently<T>(List<Future<T> Function()> tasks) async {
    if (kDebugMode) {
      developer.log('Executing ${tasks.length} concurrent tasks', name: 'BackgroundService');
    }

    try {
      final futures = tasks.map((task) => executeInBackground(task)).toList();
      return await Future.wait(futures);
    } catch (e) {
      developer.log('Concurrent tasks error: $e', name: 'BackgroundService');
      return List.filled(tasks.length, null);
    }
  }

  /// Schedules a task to run after a delay without blocking
  void scheduleDelayed(Duration delay, Future<void> Function() task) {
    Timer(delay, () {
      executeInBackground(task);
    });
  }

  /// Executes a task with timeout to prevent ANR
  Future<T?> executeWithTimeout<T>(
    Future<T> Function() task, {
    Duration timeout = const Duration(seconds: 5),
  }) async {
    try {
      return await Future.any([
        task(),
        Future.delayed(timeout, () => throw TimeoutException('Task timed out', timeout)),
      ]);
    } catch (e) {
      developer.log('Task timed out or failed: $e', name: 'BackgroundService');
      return null;
    }
  }
}

class TimeoutException implements Exception {
  final String message;
  final Duration timeout;

  TimeoutException(this.message, this.timeout);

  @override
  String toString() => 'TimeoutException: $message after ${timeout.inSeconds}s';
}
