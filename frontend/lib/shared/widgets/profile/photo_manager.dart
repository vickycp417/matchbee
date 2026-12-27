import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:http/http.dart' as http;
import '../../../core/theme/theme_manager.dart';
import '../../../core/services/api_service.dart';

class PhotoManager {
  static void showAddPhotoOptions(
    BuildContext context,
    ThemeManager themeManager,
    Function(List<XFile>) onPhotosSelected,
  ) {
    showModalBottomSheet(
      context: context,
      backgroundColor: themeManager.cardColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => Container(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Add Photo(s)',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: themeManager.textColor,
              ),
            ),
            const SizedBox(height: 20),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () {
                      Navigator.pop(context);
                      _pickPhoto(false, onPhotosSelected);
                    },
                    icon: const Icon(Icons.photo_library),
                    label: const Text('Gallery'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: themeManager.primaryColor,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () {
                      Navigator.pop(context);
                      _pickPhoto(true, onPhotosSelected);
                    },
                    icon: const Icon(Icons.camera_alt),
                    label: const Text('Camera'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: themeManager.primaryColor,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  static Future<void> _pickPhoto(
    bool useCamera,
    Function(List<XFile>) onPhotosSelected,
  ) async {
    try {
      final ImagePicker picker = ImagePicker();
      final XFile? image = await picker.pickImage(
        source: useCamera ? ImageSource.camera : ImageSource.gallery,
        maxWidth: 1920,
        maxHeight: 1920,
        imageQuality: 85,
      );

      if (image != null) {
        onPhotosSelected([image]);
      }
    } catch (e) {
      // Error handling will be done in the calling widget
      rethrow;
    }
  }

  static Future<void> uploadPhotos(
    BuildContext context,
    List<XFile> images,
    ThemeManager themeManager, {
    int? replaceIndex,
    required Function(List<String>) onSuccess,
    required Function(String) onError,
  }) async {
    if (images.isEmpty) return;

    // Show loading dialog
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        backgroundColor: themeManager.cardColor,
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(
                themeManager.primaryColor,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              replaceIndex != null
                  ? 'Replacing photo...'
                  : 'Uploading ${images.length} photo(s)...',
              style: TextStyle(color: themeManager.textColor),
            ),
          ],
        ),
      ),
    );

    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('token');

      if (token == null) {
        Navigator.pop(context); // Close loading dialog
        onError('Authentication error');
        return;
      }

      // Create multipart request
      final uri = Uri.parse('${ApiService().baseUrl}/api/users/upload-pictures');
      final request = http.MultipartRequest('POST', uri);

      // Add authorization header
      request.headers['Authorization'] = 'Bearer $token';

      // Add images to request
      for (final image in images) {
        final file = await http.MultipartFile.fromPath(
          'pictures',
          image.path,
          filename: image.name,
        );
        request.files.add(file);
      }

      // Send request
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);

      Navigator.pop(context); // Close loading dialog

      if (response.statusCode == 200 || response.statusCode == 207) {
        final uploadResponseData = jsonDecode(response.body);

        // Handle successful upload
        if (uploadResponseData['uploadedPictures'] != null) {
          final uploadedUrls = (uploadResponseData['uploadedPictures'] as List)
              .map((pic) => pic['url'] as String)
              .toList();

          onSuccess(uploadedUrls);

          // Show success message
          final successCount =
              uploadResponseData['uploadSummary']['successful'] ??
                  uploadedUrls.length;
          final failedCount = uploadResponseData['uploadSummary']['failed'] ?? 0;

          String message = 'Successfully uploaded $successCount photo(s)';
          if (failedCount > 0) {
            message += '. $failedCount upload(s) failed.';
          }

          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(message)),
          );
        }
      } else {
        // Handle error responses
        final errorData = jsonDecode(response.body);
        final errorMessage = errorData['message'] ?? 'Upload failed';
        onError(errorMessage);
      }
    } catch (e) {
      Navigator.pop(context); // Close loading dialog if still open
      onError('Upload error: ${e.toString()}');
    }
  }

  static void showFullScreenImage(
    BuildContext context,
    String imageUrl,
    int index, {
    bool canDelete = false,
    Function(int)? onDelete,
  }) {
    showDialog(
      context: context,
      barrierDismissible: true,
      builder: (context) => Dialog(
        backgroundColor: Colors.transparent,
        child: Stack(
          children: [
            Center(
              child: Hero(
                tag: 'photo_$index',
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(20),
                  child: Image.network(
                    imageUrl,
                    fit: BoxFit.contain,
                    errorBuilder: (context, error, stackTrace) {
                      return Container(
                        width: 300,
                        height: 300,
                        color: // ignore: deprecated_member_use
Colors.grey.withOpacity(0.3),
                        child: const Icon(
                          Icons.image_not_supported,
                          color: Colors.white,
                          size: 64,
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
            Positioned(
              top: 40,
              right: 20,
              child: GestureDetector(
                onTap: () => Navigator.pop(context),
                child: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.5),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.close,
                    color: Colors.white,
                    size: 24,
                  ),
                ),
              ),
            ),
            if (canDelete && onDelete != null)
              Positioned(
                top: 40,
                right: 80,
                child: GestureDetector(
                  onTap: () {
                    Navigator.pop(context);
                    onDelete(index);
                  },
                  child: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.8),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.delete,
                      color: Colors.white,
                      size: 24,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  static void showDeletePhotoConfirmation(
    BuildContext context,
    ThemeManager themeManager,
    Function() onDelete,
  ) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: themeManager.cardColor,
        title: Text(
          'Delete Photo',
          style: TextStyle(color: themeManager.textColor),
        ),
        content: Text(
          'Are you sure you want to delete this photo?',
          style: TextStyle(color: themeManager.textColor),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(
              'Cancel',
              style: TextStyle(
                color: themeManager.textColor.withOpacity(0.7),
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              onDelete();
            },
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
  }
}