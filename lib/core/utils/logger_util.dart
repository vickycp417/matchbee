import 'dart:developer' as developer;
import 'package:flutter/foundation.dart';

/// A utility class for consistent logging throughout the app
class LoggerUtil {
  // Log levels
  static const int VERBOSE = 0;
  static const int DEBUG = 1;
  static const int INFO = 2;
  static const int WARNING = 3;
  static const int ERROR = 4;

  // Current log level - change this to control verbosity
  static int _currentLogLevel = kDebugMode ? VERBOSE : INFO;

  // Set the current log level
  static void setLogLevel(int level) {
    _currentLogLevel = level;
  }

  // Log a verbose message
  static void v(String tag, String message) {
    if (_currentLogLevel <= VERBOSE) {
      _log(tag, '💬 VERBOSE: $message');
    }
  }

  // Log a debug message
  static void d(String tag, String message) {
    if (_currentLogLevel <= DEBUG) {
      _log(tag, '🐛 DEBUG: $message');
    }
  }

  // Log an info message
  static void i(String tag, String message) {
    if (_currentLogLevel <= INFO) {
      _log(tag, '📘 INFO: $message');
    }
  }

  // Log a warning message
  static void w(String tag, String message) {
    if (_currentLogLevel <= WARNING) {
      _log(tag, '⚠️ WARNING: $message');
    }
  }

  // Log an error message
  static void e(String tag, String message, [dynamic error, StackTrace? stackTrace]) {
    if (_currentLogLevel <= ERROR) {
      _log(tag, '🔥 ERROR: $message');
      if (error != null) {
        _log(tag, '🔥 ERROR DETAILS: $error');
      }
      if (stackTrace != null) {
        _log(tag, '📊 STACK TRACE: $stackTrace');
      }
    }
  }

  // Log an API request
  static void logApiRequest(String method, String url, Map<String, String>? headers, [dynamic body]) {
    if (_currentLogLevel <= DEBUG) {
      _log('API_REQUEST', '📤 $method $url');
      if (headers != null) {
        _log('API_REQUEST', '📋 Headers: $headers');
      }
      if (body != null) {
        _log('API_REQUEST', '📦 Body: $body');
      }
    }
  }

  // Log an API response
  static void logApiResponse(String url, int statusCode, String body, [Duration? responseTime]) {
    final emoji = statusCode >= 200 && statusCode < 300 
        ? '✅' 
        : (statusCode >= 400 && statusCode < 500 ? '⚠️' : '❌');
    
    String message = '$emoji Response [$statusCode]: $body';
    if (responseTime != null) {
      message += ' (${responseTime.inMilliseconds}ms)';
    }
    
    if (statusCode >= 400) {
      _log('API_RESPONSE', message);
    } else {
      _log('API_RESPONSE', message);
    }
  }

  // Log an API error
  static void logApiError(String url, dynamic error, [StackTrace? stackTrace]) {
    _log('API_ERROR', '❌ $url: $error');
    if (stackTrace != null) {
      _log('API_ERROR', '📊 STACK TRACE: $stackTrace');
    }
  }

  // Convenience methods without tag
  static void info(String message) => i('APP', message);
  static void debug(String message) => d('APP', message);
  static void error(String message, [dynamic error, StackTrace? stackTrace]) => e('APP', message, error, stackTrace);
  static void warning(String message) => w('APP', message);

  // Internal logging method
  static void _log(String tag, String message) {
    developer.log(message, name: tag);
    
    // You can add additional logging destinations here
    // For example, sending logs to a remote service in production
  }
}
