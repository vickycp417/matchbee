import 'dart:io';
import 'package:flutter/material.dart';
import 'package:camerawesome/camerawesome_plugin.dart';
import '../../../core/services/camera/unified_camera_service.dart';
import 'filter_selection_screen.dart';

class LiveCameraScreen extends StatefulWidget {
  final Function(String imagePath) onImageCaptured;
  final Function(String videoPath)? onVideoCaptured;
  final bool enableVideo;
  final bool enableLiveFilters;

  const LiveCameraScreen({
    super.key,
    required this.onImageCaptured,
    this.onVideoCaptured,
    this.enableVideo = false,
    this.enableLiveFilters = true,
  });

  @override
  State<LiveCameraScreen> createState() => _LiveCameraScreenState();
}

class _LiveCameraScreenState extends State<LiveCameraScreen> {
  final UnifiedCameraService _cameraService = UnifiedCameraService();
  bool _isInitialized = false;

  @override
  void initState() {
    super.initState();
    _initializeCamera();
  }

  Future<void> _initializeCamera() async {
    try {
      await _cameraService.initialize();
      setState(() {
        _isInitialized = true;
      });
    } catch (e) {
      _showError('Failed to initialize camera: $e');
    }
  }

  void _showError(String message) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: Colors.red,
        ),
      );
    }
  }

  void _showCapturePreview(String imagePath) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (context) => CapturePreviewSheet(
        imagePath: imagePath,
        onUseOriginal: () {
          Navigator.pop(context);
          widget.onImageCaptured(imagePath);
          Navigator.pop(context);
        },
        onApplyFilters: () {
          Navigator.pop(context);
          _showFilterSelection(imagePath);
        },
        onRetake: () {
          Navigator.pop(context);
        },
      ),
    );
  }

  void _showFilterSelection(String imagePath) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => FilterSelectionScreen(
          imagePath: imagePath,
          onFilterApplied: (filteredPath) {
            widget.onImageCaptured(filteredPath);
            Navigator.pop(context); // Close camera screen
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: _isInitialized ? _buildCameraView() : _buildLoadingView(),
    );
  }

  Widget _buildLoadingView() {
    return const Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          CircularProgressIndicator(color: Color(0xFF00ffff)),
          SizedBox(height: 16),
          Text(
            'Initializing Camera...',
            style: TextStyle(
              color: Colors.white,
              fontSize: 16,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCameraView() {
    return Stack(
      children: [
        // Camera view
        Positioned.fill(
          child: CameraAwesomeBuilder.awesome(
            saveConfig: SaveConfig.photo(),
            onMediaTap: (mediaCapture) {
              // Handle photo capture
              final capturedPath = mediaCapture.captureRequest.path;
              if (capturedPath != null) {
                _showCapturePreview(capturedPath);
              }
            },
            previewFit: CameraPreviewFit.cover,
            theme: AwesomeTheme(
              bottomActionsBackgroundColor: // ignore: deprecated_member_use
Colors.black.withOpacity(0.5),
              buttonTheme: AwesomeButtonTheme(
                backgroundColor: Colors.white,
                foregroundColor: Colors.black,
              ),
            ),
          ),
        ),
        
        // Top controls
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          child: SafeArea(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
                    Colors.transparent,
                  ],
                ),
              ),
              child: Row(
                children: [
                  IconButton(
                    icon: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.5),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: const Icon(
                        Icons.close,
                        color: Colors.white,
                      ),
                    ),
                    onPressed: () => Navigator.pop(context),
                  ),
                  const Spacer(),
                  if (widget.enableLiveFilters)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0xFF00ffff).withOpacity(0.2),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: const Color(0xFF00ffff),
                          width: 1,
                        ),
                      ),
                      child: const Text(
                        'Live Filters ON',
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
          ),
        ),
        
        // Bottom instruction text
        Positioned(
          bottom: 40,
          left: 0,
          right: 0,
          child: SafeArea(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Text(
                widget.enableLiveFilters 
                    ? 'Swipe to change filters • Tap to capture with live preview'
                    : 'Tap to capture • Apply filters after taking photo',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 14,
                  shadows: [
                    Shadow(
                      color: Colors.black,
                      blurRadius: 4,
                    ),
                  ],
                ),
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class CapturePreviewSheet extends StatelessWidget {
  final String imagePath;
  final VoidCallback onUseOriginal;
  final VoidCallback onApplyFilters;
  final VoidCallback onRetake;

  const CapturePreviewSheet({
    super.key,
    required this.imagePath,
    required this.onUseOriginal,
    required this.onApplyFilters,
    required this.onRetake,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.8,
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
      child: Column(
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
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 20),
            child: Text(
              'Photo Captured!',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontSize: 24,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
          
          const SizedBox(height: 20),
          
          // Image preview
          Expanded(
            child: Container(
              margin: const EdgeInsets.symmetric(horizontal: 20),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: const Color(0xFF00ffff).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: Image.file(
                  File(imagePath),
                  fit: BoxFit.cover,
                  width: double.infinity,
                ),
              ),
            ),
          ),
          
          const SizedBox(height: 20),
          
          // Action buttons
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Column(
              children: [
                // Use original button
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: onUseOriginal,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF00ffff),
                      foregroundColor: const Color(0xFF111418),
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: const Text(
                      'Use Original Photo',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
                
                const SizedBox(height: 12),
                
                // Apply filters button
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton(
                    onPressed: onApplyFilters,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: const Color(0xFF00ffff),
                      side: const BorderSide(color: Color(0xFF00ffff)),
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.tune),
                        SizedBox(width: 8),
                        Text(
                          'Apply Filters',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                
                const SizedBox(height: 12),
                
                // Retake button
                TextButton(
                  onPressed: onRetake,
                  child: const Text(
                    'Retake Photo',
                    style: TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 16,
                    ),
                  ),
                ),
              ],
            ),
          ),
          
          const SizedBox(height: 20),
        ],
      ),
    );
  }
}