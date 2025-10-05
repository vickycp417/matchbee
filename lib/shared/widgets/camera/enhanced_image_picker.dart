import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:permission_handler/permission_handler.dart';
import '../../../core/services/camera/unified_camera_service.dart';
import 'live_camera_screen.dart';
import 'filter_selection_screen.dart';

class EnhancedImagePicker extends StatelessWidget {
  final Function(String imagePath) onImageSelected;
  final bool enableLiveCamera;
  final bool enableFilters;
  final bool enableVideo;

  const EnhancedImagePicker({
    super.key,
    required this.onImageSelected,
    this.enableLiveCamera = true,
    this.enableFilters = true,
    this.enableVideo = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFF1a1a2e),
            Color(0xFF111418),
          ],
        ),
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(24),
          topRight: Radius.circular(24),
        ),
      ),
      child: SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Handle
            Container(
              margin: const EdgeInsets.symmetric(vertical: 12),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            
            // Header
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Row(
                children: [
                  const Text(
                    'Send Image',
                    style: TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF00ffff),
                    ),
                  ),
                  const Spacer(),
                  if (enableFilters)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFF00ffff).withOpacity(0.2),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: const Color(0xFF00ffff),
                          width: 1,
                        ),
                      ),
                      child: const Text(
                        'Filters Available',
                        style: TextStyle(
                          color: Color(0xFF00ffff),
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                ],
              ),
            ),
            
            const SizedBox(height: 20),
            
            // Options
            if (enableLiveCamera) ...[
              _buildOption(
                context,
                icon: Icons.camera_alt,
                title: 'Live Camera',
                subtitle: enableFilters 
                    ? 'Take photo with real-time filters'
                    : 'Take a new photo',
                onTap: () => _openLiveCamera(context),
                gradient: [
                  const Color(0xFF00ffff).withOpacity(0.2),
                  const Color(0xFF00ffff).withOpacity(0.1),
                ],
                iconColor: const Color(0xFF00ffff),
              ),
              
              const SizedBox(height: 16),
            ],
            
            _buildOption(
              context,
              icon: Icons.photo_camera,
              title: 'Camera',
              subtitle: enableFilters 
                  ? 'Take photo and apply filters'
                  : 'Take a photo with device camera',
              onTap: () => _takePicture(context),
              gradient: [
                const Color(0xFF00ffff).withOpacity(0.15),
                const Color(0xFF00ffff).withOpacity(0.08),
              ],
              iconColor: const Color(0xFF00ffff),
            ),
            
            const SizedBox(height: 16),
            
            _buildOption(
              context,
              icon: Icons.photo_library,
              title: 'Photo Library',
              subtitle: enableFilters 
                  ? 'Choose from gallery and add filters'
                  : 'Select from your photos',
              onTap: () => _pickFromGallery(context),
              gradient: [
                const Color(0xFF00ffff).withOpacity(0.15),
                const Color(0xFF00ffff).withOpacity(0.08),
              ],
              iconColor: const Color(0xFF00ffff),
            ),
            
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Widget _buildOption(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
    required List<Color> gradient,
    required Color iconColor,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: gradient,
            ),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: const Color(0xFF00ffff).withOpacity(0.3),
              width: 1,
            ),
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      iconColor.withOpacity(0.2),
                      iconColor.withOpacity(0.1),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  icon,
                  color: iconColor,
                  size: 24,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 14,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                Icons.arrow_forward_ios,
                color: iconColor.withOpacity(0.6),
                size: 16,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openLiveCamera(BuildContext context) async {
    try {
      // Check camera permission
      final cameraStatus = await Permission.camera.request();
      if (cameraStatus != PermissionStatus.granted) {
        _showError(context, 'Camera permission is required');
        return;
      }

      Navigator.pop(context); // Close picker
      
      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (context) => LiveCameraScreen(
            onImageCaptured: onImageSelected,
            enableVideo: enableVideo,
            enableLiveFilters: enableFilters,
          ),
        ),
      );
    } catch (e) {
      _showError(context, 'Failed to open camera: $e');
    }
  }

  Future<void> _takePicture(BuildContext context) async {
    try {
      final ImagePicker picker = ImagePicker();
      final XFile? image = await picker.pickImage(
        source: ImageSource.camera,
        maxWidth: 1200,
        maxHeight: 1200,
        imageQuality: 85,
      );

      if (image != null) {
        Navigator.pop(context); // Close picker
        
        if (enableFilters) {
          await _showFilterSelection(context, image.path);
        } else {
          onImageSelected(image.path);
        }
      }
    } catch (e) {
      _showError(context, 'Failed to take picture: $e');
    }
  }

  Future<void> _pickFromGallery(BuildContext context) async {
    try {
      final ImagePicker picker = ImagePicker();
      final XFile? image = await picker.pickImage(
        source: ImageSource.gallery,
        maxWidth: 1200,
        maxHeight: 1200,
        imageQuality: 85,
      );

      if (image != null) {
        Navigator.pop(context); // Close picker
        
        if (enableFilters) {
          await _showFilterSelection(context, image.path);
        } else {
          onImageSelected(image.path);
        }
      }
    } catch (e) {
      _showError(context, 'Failed to pick image: $e');
    }
  }

  Future<void> _showFilterSelection(BuildContext context, String imagePath) async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => FilterSelectionScreen(
          imagePath: imagePath,
          onFilterApplied: onImageSelected,
        ),
      ),
    );
  }

  void _showError(BuildContext context, String message) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Container(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: Colors.red.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Icon(
                    Icons.error,
                    color: Colors.red,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    message,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
          backgroundColor: const Color(0xFF1a1a2e),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color: Colors.red.withOpacity(0.3),
              width: 1,
            ),
          ),
          margin: const EdgeInsets.all(16),
        ),
      );
    }
  }
}

/// Show enhanced image picker as modal bottom sheet
Future<void> showEnhancedImagePicker({
  required BuildContext context,
  required Function(String imagePath) onImageSelected,
  bool enableLiveCamera = true,
  bool enableFilters = true,
  bool enableVideo = false,
}) {
  return showModalBottomSheet(
    context: context,
    backgroundColor: Colors.transparent,
    isScrollControlled: true,
    builder: (context) => EnhancedImagePicker(
      onImageSelected: onImageSelected,
      enableLiveCamera: enableLiveCamera,
      enableFilters: enableFilters,
      enableVideo: enableVideo,
    ),
  ).then((_) => {});
}