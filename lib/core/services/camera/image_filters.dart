import 'package:image/image.dart' as img;
import 'dart:math' as math;

/// Custom filter implementation for image processing
abstract class ImageFilter {
  String get name;
  String get description;
  Future<img.Image> apply(img.Image image);
}

/// No filter - returns original image
class NoFilter extends ImageFilter {
  @override
  String get name => 'Original';
  
  @override
  String get description => 'No filter applied';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    return img.copyResize(image, width: image.width, height: image.height);
  }
}

/// Vintage filter with warm tones
class VintageFilter extends ImageFilter {
  @override
  String get name => 'Vintage';
  
  @override
  String get description => 'Warm vintage look with soft contrast';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Apply vintage effect
        final newR = math.min(255, (r * 1.2 + 30).round());
        final newG = math.min(255, (g * 1.1 + 20).round());
        final newB = math.max(0, (b * 0.9 - 10).round());
        
        result.setPixel(x, y, img.ColorRgba8(newR, newG, newB, a));
      }
    }
    
    return result;
  }
}

/// Cool blue filter
class CoolBlueFilter extends ImageFilter {
  @override
  String get name => 'Cool Blue';
  
  @override
  String get description => 'Cool blue tones with enhanced contrast';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Apply cool blue effect
        final newR = math.max(0, (r * 0.8 - 20).round());
        final newG = math.min(255, (g * 1.0).round());
        final newB = math.min(255, (b * 1.3 + 30).round());
        
        result.setPixel(x, y, img.ColorRgba8(newR, newG, newB, a));
      }
    }
    
    return result;
  }
}

/// Warm sunset filter
class SunsetFilter extends ImageFilter {
  @override
  String get name => 'Sunset';
  
  @override
  String get description => 'Warm sunset glow with golden tones';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Apply sunset effect
        final newR = math.min(255, (r * 1.3 + 40).round());
        final newG = math.min(255, (g * 1.15 + 25).round());
        final newB = math.max(0, (b * 0.7 - 20).round());
        
        result.setPixel(x, y, img.ColorRgba8(newR, newG, newB, a));
      }
    }
    
    return result;
  }
}

/// Black and white filter
class BlackWhiteFilter extends ImageFilter {
  @override
  String get name => 'Black & White';
  
  @override
  String get description => 'Classic monochrome effect';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Calculate grayscale value using luminance formula
        final gray = (0.299 * r + 0.587 * g + 0.114 * b).round();
        
        result.setPixel(x, y, img.ColorRgba8(gray, gray, gray, a));
      }
    }
    
    return result;
  }
}

/// Sepia filter
class SepiaFilter extends ImageFilter {
  @override
  String get name => 'Sepia';
  
  @override
  String get description => 'Classic sepia tone effect';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Apply sepia transformation
        final newR = math.min(255, (r * 0.393 + g * 0.769 + b * 0.189).round());
        final newG = math.min(255, (r * 0.349 + g * 0.686 + b * 0.168).round());
        final newB = math.min(255, (r * 0.272 + g * 0.534 + b * 0.131).round());
        
        result.setPixel(x, y, img.ColorRgba8(newR, newG, newB, a));
      }
    }
    
    return result;
  }
}

/// High contrast filter
class HighContrastFilter extends ImageFilter {
  @override
  String get name => 'High Contrast';
  
  @override
  String get description => 'Enhanced contrast and vibrant colors';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Apply high contrast
        final factor = 1.5; // Contrast factor
        final newR = math.max(0, math.min(255, ((r - 128) * factor + 128).round()));
        final newG = math.max(0, math.min(255, ((g - 128) * factor + 128).round()));
        final newB = math.max(0, math.min(255, ((b - 128) * factor + 128).round()));
        
        result.setPixel(x, y, img.ColorRgba8(newR, newG, newB, a));
      }
    }
    
    return result;
  }
}

/// Soft glow filter
class SoftGlowFilter extends ImageFilter {
  @override
  String get name => 'Soft Glow';
  
  @override
  String get description => 'Soft dreamy glow effect';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Apply soft glow effect
        final glowFactor = 0.3;
        final newR = math.min(255, (r + (255 - r) * glowFactor).round());
        final newG = math.min(255, (g + (255 - g) * glowFactor).round());
        final newB = math.min(255, (b + (255 - b) * glowFactor).round());
        
        result.setPixel(x, y, img.ColorRgba8(newR, newG, newB, a));
      }
    }
    
    return result;
  }
}

/// Vibrant filter
class VibrantFilter extends ImageFilter {
  @override
  String get name => 'Vibrant';
  
  @override
  String get description => 'Enhanced saturation and vivid colors';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Increase saturation
        final max = math.max(r, math.max(g, b));
        final min = math.min(r, math.min(g, b));
        final delta = max - min;
        
        if (delta == 0) {
          // Grayscale pixel, no change
          result.setPixel(x, y, img.ColorRgba8(r, g, b, a));
          continue;
        }
        
        final saturationBoost = 1.4;
        final newR = math.max(0, math.min(255, (r + (r - min) * (saturationBoost - 1)).round()));
        final newG = math.max(0, math.min(255, (g + (g - min) * (saturationBoost - 1)).round()));
        final newB = math.max(0, math.min(255, (b + (b - min) * (saturationBoost - 1)).round()));
        
        result.setPixel(x, y, img.ColorRgba8(newR, newG, newB, a));
      }
    }
    
    return result;
  }
}

/// Mood filter - Dreamy
class DreamyFilter extends ImageFilter {
  @override
  String get name => 'Dreamy';
  
  @override
  String get description => 'Soft and ethereal dreamy effect';
  
  @override
  Future<img.Image> apply(img.Image image) async {
    final result = img.copyResize(image, width: image.width, height: image.height);
    
    for (int y = 0; y < result.height; y++) {
      for (int x = 0; x < result.width; x++) {
        final pixel = result.getPixel(x, y);
        final r = pixel.r.toInt();
        final g = pixel.g.toInt();
        final b = pixel.b.toInt();
        final a = pixel.a.toInt();
        
        // Apply dreamy effect - soften and add slight purple tint
        final newR = math.min(255, (r * 0.95 + 15).round());
        final newG = math.min(255, (g * 0.97 + 10).round());
        final newB = math.min(255, (b * 1.05 + 20).round());
        
        result.setPixel(x, y, img.ColorRgba8(newR, newG, newB, a));
      }
    }
    
    return result;
  }
}

/// Filter factory to get all available filters
class FilterFactory {
  static List<ImageFilter> getAllFilters() {
    return [
      NoFilter(),
      VintageFilter(),
      CoolBlueFilter(),
      SunsetFilter(),
      BlackWhiteFilter(),
      SepiaFilter(),
      HighContrastFilter(),
      SoftGlowFilter(),
      VibrantFilter(),
      DreamyFilter(),
    ];
  }
  
  static ImageFilter getFilterByName(String name) {
    final filters = getAllFilters();
    return filters.firstWhere(
      (filter) => filter.name == name,
      orElse: () => NoFilter(),
    );
  }
}