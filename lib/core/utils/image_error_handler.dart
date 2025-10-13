import 'package:flutter/material.dart';

/// Global image error handler utility
class ImageErrorHandler {
  /// Handle image loading errors globally
  static void handleImageError(Object error, StackTrace? stackTrace) {
    // Log the error for debugging
    debugPrint('Image loading error: $error');
    
    // You can add more sophisticated error handling here:
    // - Send to crash reporting service
    // - Log to analytics
    // - Show user-friendly error messages
  }

  /// Create a safe image provider that handles errors
  static ImageProvider? safeImageProvider(String? imageUrl) {
    if (imageUrl == null || imageUrl.isEmpty) {
      return null;
    }
    
    return NetworkImage(imageUrl);
  }

  /// Create a safe background image decoration
  static DecorationImage? safeBackgroundImage(String? imageUrl) {
    if (imageUrl == null || imageUrl.isEmpty) {
      return null;
    }
    
    return DecorationImage(
      image: NetworkImage(imageUrl),
      fit: BoxFit.cover,
      onError: (error, stackTrace) {
        handleImageError(error, stackTrace);
      },
    );
  }

  /// Create a default placeholder widget for failed images
  static Widget defaultPlaceholder({
    double? width,
    double? height,
    IconData icon = Icons.person,
    Color? backgroundColor,
    Color? iconColor,
  }) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: backgroundColor ?? Colors.grey[300],
        shape: width == height ? BoxShape.circle : BoxShape.rectangle,
      ),
      child: Icon(
        icon,
        color: iconColor ?? Colors.grey[600],
        size: (width != null && height != null) 
            ? (width < height ? width : height) * 0.5 
            : 24,
      ),
    );
  }
}