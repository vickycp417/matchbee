import 'dart:io';
import 'dart:typed_data';
import 'package:camerawesome/camerawesome_plugin.dart';
import 'package:flutter/foundation.dart';
import 'package:image/image.dart' as img;
import 'package:path_provider/path_provider.dart';
import 'package:flutter/services.dart';
import 'package:flutter/material.dart';
import 'package:path/path.dart' as path;
import 'image_filters.dart';

/// Unified Camera Service that combines live camera functionality and static image filtering
class UnifiedCameraService {
  static final UnifiedCameraService _instance = UnifiedCameraService._internal();
  factory UnifiedCameraService() => _instance;
  UnifiedCameraService._internal();

  // Camera state
  bool _isInitialized = false;
  
  // Filter presets
  List<ImageFilter> _availableFilters = [];
  
  /// Initialize the unified camera service
  Future<void> initialize() async {
    if (_isInitialized) return;
    
    try {
      // Initialize custom filters
      await _initializeFilters();
      _isInitialized = true;
      if (kDebugMode) {
        print('✅ UnifiedCameraService initialized successfully');
      }
    } catch (e) {
      if (kDebugMode) {
        print('❌ Failed to initialize UnifiedCameraService: $e');
      }
      rethrow;
    }
  }

  /// Initialize filter presets
  Future<void> _initializeFilters() async {
    _availableFilters = FilterFactory.getAllFilters();
    if (kDebugMode) {
      print('📷 Loaded ${_availableFilters.length} custom filters');
    }
  }

  /// Get camera builder for live camera functionality
  Widget getCameraBuilder({
    bool enableAudio = false,
    ImageFilter? selectedFilter,
  }) {
    if (!_isInitialized) {
      throw StateError('UnifiedCameraService not initialized. Call initialize() first.');
    }

    return CameraAwesomeBuilder.awesome(
      saveConfig: SaveConfig.photo(),
      onMediaTap: (mediaCapture) {
        if (kDebugMode) {
          print('📸 Media capture: ${mediaCapture.captureRequest.path}');
        }
      },
      previewFit: CameraPreviewFit.cover,
      theme: AwesomeTheme(
        bottomActionsBackgroundColor: Colors.black.withOpacity(0.5),
        buttonTheme: AwesomeButtonTheme(
          backgroundColor: Colors.white,
          foregroundColor: Colors.black,
        ),
      ),
    );
  }

  /// Get available filters for selection
  List<ImageFilter> getAvailableFilters() {
    if (!_isInitialized) {
      throw StateError('UnifiedCameraService not initialized. Call initialize() first.');
    }
    return List.from(_availableFilters);
  }

  /// Apply filter to an image from file path
  Future<FilterResult> applyFilterToImage({
    required String imagePath,
    required ImageFilter filter,
  }) async {
    if (!_isInitialized) {
      throw StateError('UnifiedCameraService not initialized. Call initialize() first.');
    }

    try {
      // Read the original image
      final imageFile = File(imagePath);
      if (!await imageFile.exists()) {
        throw FileSystemException('Image file not found', imagePath);
      }

      final imageBytes = await imageFile.readAsBytes();
      final originalImage = img.decodeImage(imageBytes);
      
      if (originalImage == null) {
        throw FormatException('Could not decode image from $imagePath');
      }

      // Apply the filter
      final filteredImage = await filter.apply(originalImage);
      
      // Save the filtered image
      final outputPath = await _generateFilteredImagePath(imagePath, filter);
      final filteredBytes = Uint8List.fromList(img.encodeJpg(filteredImage, quality: 90));
      
      final outputFile = File(outputPath);
      await outputFile.writeAsBytes(filteredBytes);

      return FilterResult(
        originalPath: imagePath,
        filteredPath: outputPath,
        filter: filter,
        success: true,
      );
    } catch (e) {
      if (kDebugMode) {
        print('❌ Error applying filter ${filter.name}: $e');
      }
      return FilterResult(
        originalPath: imagePath,
        filteredPath: '',
        filter: filter,
        success: false,
        error: e.toString(),
      );
    }
  }

  /// Generate filter previews for an image
  Future<List<FilterPreview>> generateFilterPreviews({
    required String imagePath,
    List<ImageFilter>? filters,
    int thumbnailSize = 150,
  }) async {
    if (!_isInitialized) {
      throw StateError('UnifiedCameraService not initialized. Call initialize() first.');
    }

    final filtersToProcess = filters ?? _availableFilters;
    final previews = <FilterPreview>[];

    try {
      // Read and resize image for preview generation
      final imageFile = File(imagePath);
      final imageBytes = await imageFile.readAsBytes();
      final originalImage = img.decodeImage(imageBytes);
      
      if (originalImage == null) {
        throw FormatException('Could not decode image from $imagePath');
      }

      // Create thumbnail for faster processing
      final thumbnail = img.copyResize(
        originalImage, 
        width: thumbnailSize, 
        height: thumbnailSize,
        interpolation: img.Interpolation.linear,
      );

      // Generate preview for each filter
      for (final filter in filtersToProcess) {
        try {
          final filteredThumbnail = await filter.apply(thumbnail);
          final previewBytes = Uint8List.fromList(img.encodePng(filteredThumbnail));
          
          previews.add(FilterPreview(
            filter: filter,
            previewBytes: previewBytes,
            displayName: filter.name,
            description: filter.description,
          ));
        } catch (e) {
          if (kDebugMode) {
            print('⚠️ Failed to generate preview for ${filter.name}: $e');
          }
          // Continue with other filters even if one fails
        }
      }

      return previews;
    } catch (e) {
      if (kDebugMode) {
        print('❌ Error generating filter previews: $e');
      }
      return [];
    }
  }

  /// Generate unique output path for filtered image
  Future<String> _generateFilteredImagePath(String originalPath, ImageFilter filter) async {
    final directory = await getTemporaryDirectory();
    final originalFile = File(originalPath);
    final originalName = path.basenameWithoutExtension(originalFile.path);
    final timestamp = DateTime.now().millisecondsSinceEpoch;
    final filterName = filter.name.toLowerCase().replaceAll(' ', '_').replaceAll('&', 'and');
    
    return path.join(directory.path, '${originalName}_${filterName}_$timestamp.jpg');
  }

  /// Clean up temporary files
  Future<void> cleanupTempFiles() async {
    try {
      final tempDir = await getTemporaryDirectory();
      final files = tempDir.listSync();
      
      for (final file in files) {
        if (file is File && 
            (file.path.contains('camerawesome_') || 
             file.path.contains('_filter_') ||
             file.path.endsWith('_filtered.jpg'))) {
          try {
            await file.delete();
          } catch (e) {
            if (kDebugMode) {
              print('⚠️ Could not delete temp file ${file.path}: $e');
            }
          }
        }
      }
      if (kDebugMode) {
        print('🧹 Cleaned up temporary camera files');
      }
    } catch (e) {
      if (kDebugMode) {
        print('⚠️ Error during cleanup: $e');
      }
    }
  }

  /// Check if service is initialized
  bool get isInitialized => _isInitialized;

  /// Get filter by name
  ImageFilter? getFilterByName(String name) {
    try {
      return _availableFilters.firstWhere((filter) => filter.name == name);
    } catch (e) {
      return null;
    }
  }

  /// Dispose resources
  void dispose() {
    _availableFilters.clear();
    _isInitialized = false;
    if (kDebugMode) {
      print('🗑️ UnifiedCameraService disposed');
    }
  }
}

/// Represents a filter preview with thumbnail
class FilterPreview {
  final ImageFilter filter;
  final Uint8List previewBytes;
  final String displayName;
  final String description;

  FilterPreview({
    required this.filter,
    required this.previewBytes,
    required this.displayName,
    required this.description,
  });
}

/// Represents the result of applying a filter
class FilterResult {
  final String originalPath;
  final String filteredPath;
  final ImageFilter filter;
  final bool success;
  final String? error;

  FilterResult({
    required this.originalPath,
    required this.filteredPath,
    required this.filter,
    required this.success,
    this.error,
  });
}