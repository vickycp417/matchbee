import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Graphics performance optimization utility
/// Helps prevent and handle Android graphics buffer allocation errors
class GraphicsOptimizer {
  static bool _isInitialized = false;
  static const _methodChannel = MethodChannel('graphics_optimizer');

  /// Initialize graphics optimizations
  static Future<void> initialize() async {
    if (_isInitialized) return;

    try {
      // Configure memory management
      await _configureMemoryManagement();
      
      // Set up error handling for graphics issues
      _setupGraphicsErrorHandling();
      
      // Configure image cache settings
      _configureImageCache();
      
      _isInitialized = true;
      debugPrint('Graphics optimizer initialized successfully');
    } catch (e) {
      debugPrint('Failed to initialize graphics optimizer: $e');
    }
  }

  /// Configure memory management for better graphics performance
  static Future<void> _configureMemoryManagement() async {
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      try {
        // Configure image cache size based on device memory
        final deviceMemory = await _getDeviceMemory();
        final imageCacheSize = (deviceMemory * 0.25).round(); // 25% of device memory
        
        imageCache.maximumSize = imageCacheSize;
        imageCache.maximumSizeBytes = imageCacheSize * 1024 * 1024; // Convert to bytes
        
        debugPrint('Image cache configured: ${imageCacheSize}MB');
      } catch (e) {
        debugPrint('Failed to configure memory management: $e');
      }
    }
  }

  /// Get device memory in MB
  static Future<int> _getDeviceMemory() async {
    try {
      // Try to get actual device memory, fallback to reasonable default
      return await _methodChannel.invokeMethod<int>('getDeviceMemory') ?? 2048;
    } catch (e) {
      // Fallback to 2GB if we can't determine device memory
      return 2048;
    }
  }

  /// Set up error handling for graphics-related issues
  static void _setupGraphicsErrorHandling() {
    FlutterError.onError = (FlutterErrorDetails details) {
      // Check if this is a graphics-related error that we can safely ignore
      if (_isGraphicsError(details.exception.toString())) {
        debugPrint('Graphics error handled: ${details.exception}');
        return;
      }
      
      // For non-graphics errors, use default handling
      FlutterError.presentError(details);
    };
  }

  /// Check if an error is graphics-related and non-critical
  static bool _isGraphicsError(String error) {
    final graphicsErrorPatterns = [
      'GraphicBuffer',
      'Surface::disconnect',
      'qdgralloc',
      'GetGpuPixelFormat',
      'AdrenoUtils',
      'BufferQueueProducer',
      'AHardwareBuffer',
      'Unknown Format 0',
      'Memory Layout input parameter validation failed',
    ];

    return graphicsErrorPatterns.any((pattern) => 
        error.toLowerCase().contains(pattern.toLowerCase()));
  }

  /// Configure image cache for optimal performance
  static void _configureImageCache() {
    // Set reasonable defaults for image cache
    imageCache.maximumSize = 100; // Maximum number of cached images
    imageCache.maximumSizeBytes = 50 * 1024 * 1024; // 50MB maximum cache size
    
    debugPrint('Image cache configured with optimized settings');
  }

  /// Perform memory cleanup
  static Future<void> performMemoryCleanup() async {
    try {
      // Clear image cache
      imageCache.clear();
      imageCache.clearLiveImages();
      
      // Force garbage collection on Android
      if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
        await _methodChannel.invokeMethod('performGC');
      }
      
      debugPrint('Memory cleanup performed');
    } catch (e) {
      debugPrint('Memory cleanup failed: $e');
    }
  }

  /// Handle low memory warning
  static Future<void> handleLowMemory() async {
    try {
      // Aggressive cleanup for low memory situations
      imageCache.clear();
      imageCache.clearLiveImages();
      
      // Reduce cache sizes temporarily
      final originalMaxSize = imageCache.maximumSize;
      final originalMaxBytes = imageCache.maximumSizeBytes;
      
      imageCache.maximumSize = (originalMaxSize * 0.5).round();
      imageCache.maximumSizeBytes = (originalMaxBytes * 0.5).round();
      
      debugPrint('Low memory handling applied');
      
      // Restore original sizes after a delay
      Future.delayed(const Duration(minutes: 2), () {
        imageCache.maximumSize = originalMaxSize;
        imageCache.maximumSizeBytes = originalMaxBytes;
        debugPrint('Cache sizes restored after low memory event');
      });
    } catch (e) {
      debugPrint('Low memory handling failed: $e');
    }
  }

  /// Check if device supports hardware acceleration
  static Future<bool> isHardwareAccelerated() async {
    try {
      if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
        return await _methodChannel.invokeMethod<bool>('isHardwareAccelerated') ?? true;
      }
      return true;
    } catch (e) {
      debugPrint('Failed to check hardware acceleration: $e');
      return true; // Assume supported
    }
  }

  /// Get graphics driver info for debugging
  static Future<Map<String, String>> getGraphicsInfo() async {
    try {
      if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
        final info = await _methodChannel.invokeMethod<Map>('getGraphicsInfo');
        return Map<String, String>.from(info ?? {});
      }
      return {};
    } catch (e) {
      debugPrint('Failed to get graphics info: $e');
      return {};
    }
  }
}

/// Widget that automatically handles graphics optimization
class OptimizedApp extends StatefulWidget {
  final Widget child;
  
  const OptimizedApp({super.key, required this.child});

  @override
  State<OptimizedApp> createState() => _OptimizedAppState();
}

class _OptimizedAppState extends State<OptimizedApp> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    GraphicsOptimizer.initialize();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    
    switch (state) {
      case AppLifecycleState.paused:
        // Perform cleanup when app is paused
        GraphicsOptimizer.performMemoryCleanup();
        break;
      case AppLifecycleState.resumed:
        // Re-initialize if needed when app resumes
        GraphicsOptimizer.initialize();
        break;
      case AppLifecycleState.detached:
        // Final cleanup when app is closing
        GraphicsOptimizer.performMemoryCleanup();
        break;
      default:
        break;
    }
  }

  @override
  void didHaveMemoryPressure() {
    super.didHaveMemoryPressure();
    // Handle memory pressure
    GraphicsOptimizer.handleLowMemory();
  }

  @override
  Widget build(BuildContext context) {
    return widget.child;
  }
}