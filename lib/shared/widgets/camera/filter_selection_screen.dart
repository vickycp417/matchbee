import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../../../core/services/camera/unified_camera_service.dart';
import '../../../core/services/camera/image_filters.dart';

class FilterSelectionScreen extends StatefulWidget {
  final String imagePath;
  final Function(String filteredPath) onFilterApplied;

  const FilterSelectionScreen({
    Key? key,
    required this.imagePath,
    required this.onFilterApplied,
  }) : super(key: key);

  @override
  State<FilterSelectionScreen> createState() => _FilterSelectionScreenState();
}

class _FilterSelectionScreenState extends State<FilterSelectionScreen> {
  final UnifiedCameraService _cameraService = UnifiedCameraService();
  
  List<FilterPreview> _filterPreviews = [];
  bool _isGeneratingPreviews = false;
  FilterPreview? _selectedFilter;
  bool _isApplyingFilter = false;

  @override
  void initState() {
    super.initState();
    _generateFilterPreviews();
  }

  Future<void> _generateFilterPreviews() async {
    setState(() {
      _isGeneratingPreviews = true;
    });

    try {
      final previews = await _cameraService.generateFilterPreviews(
        imagePath: widget.imagePath,
      );
      
      setState(() {
        _filterPreviews = previews;
        _isGeneratingPreviews = false;
        // Select original (first) filter by default
        if (previews.isNotEmpty) {
          _selectedFilter = previews.first;
        }
      });
    } catch (e) {
      setState(() {
        _isGeneratingPreviews = false;
      });
      _showError('Failed to generate filter previews: $e');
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

  Future<void> _applySelectedFilter() async {
    if (_selectedFilter == null) return;

    setState(() {
      _isApplyingFilter = true;
    });

    try {
      String finalPath;
      
      if (_selectedFilter!.filter.name == 'Original') {
        // Use original image
        finalPath = widget.imagePath;
      } else {
        // Apply the selected filter to the full-size image
        final result = await _cameraService.applyFilterToImage(
          imagePath: widget.imagePath,
          filter: _selectedFilter!.filter,
        );
        
        if (result.success) {
          finalPath = result.filteredPath;
        } else {
          throw Exception(result.error ?? 'Failed to apply filter');
        }
      }

      widget.onFilterApplied(finalPath);
      
    } catch (e) {
      setState(() {
        _isApplyingFilter = false;
      });
      _showError('Failed to apply filter: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        title: const Text(
          'Choose Filter',
          style: TextStyle(color: Colors.white),
        ),
        leading: IconButton(
          icon: const Icon(Icons.close, color: Colors.white),
          onPressed: () => Navigator.of(context).pop(),
        ),
        actions: [
          if (_selectedFilter != null && !_isApplyingFilter)
            TextButton(
              onPressed: _applySelectedFilter,
              child: const Text(
                'Apply',
                style: TextStyle(
                  color: Colors.blue,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          if (_isApplyingFilter)
            const Padding(
              padding: EdgeInsets.all(16.0),
              child: SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.blue),
                ),
              ),
            ),
        ],
      ),
      body: Column(
        children: [
          // Large preview of selected filter
          Expanded(
            flex: 3,
            child: Container(
              width: double.infinity,
              margin: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                color: Colors.grey[900],
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: _selectedFilter != null
                    ? _buildPreviewImage(_selectedFilter!)
                    : _buildOriginalImage(),
              ),
            ),
          ),
          
          // Filter description
          if (_selectedFilter != null)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              child: Column(
                children: [
                  Text(
                    _selectedFilter!.displayName,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    _selectedFilter!.description,
                    style: const TextStyle(
                      color: Colors.grey,
                      fontSize: 14,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          
          // Filter selection grid
          Container(
            height: 120,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: _isGeneratingPreviews
                ? const Center(
                    child: CircularProgressIndicator(
                      valueColor: AlwaysStoppedAnimation<Color>(Colors.blue),
                    ),
                  )
                : ListView.builder(
                    scrollDirection: Axis.horizontal,
                    itemCount: _filterPreviews.length,
                    itemBuilder: (context, index) {
                      final filterPreview = _filterPreviews[index];
                      final isSelected = _selectedFilter == filterPreview;
                      
                      return GestureDetector(
                        onTap: () {
                          setState(() {
                            _selectedFilter = filterPreview;
                          });
                        },
                        child: Container(
                          width: 80,
                          margin: const EdgeInsets.only(right: 12),
                          child: Column(
                            children: [
                              Container(
                                width: 80,
                                height: 80,
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(
                                    color: isSelected ? Colors.blue : Colors.transparent,
                                    width: 2,
                                  ),
                                ),
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(6),
                                  child: Image.memory(
                                    filterPreview.previewBytes,
                                    fit: BoxFit.cover,
                                    errorBuilder: (context, error, stackTrace) {
                                      return Container(
                                        color: Colors.grey[800],
                                        child: const Icon(
                                          Icons.image_not_supported,
                                          color: Colors.grey,
                                        ),
                                      );
                                    },
                                  ),
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                filterPreview.displayName,
                                style: TextStyle(
                                  color: isSelected ? Colors.blue : Colors.white,
                                  fontSize: 12,
                                  fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                                ),
                                textAlign: TextAlign.center,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
          
          const SizedBox(height: 20),
        ],
      ),
    );
  }

  Widget _buildPreviewImage(FilterPreview filterPreview) {
    if (filterPreview.filter.name == 'Original') {
      return _buildOriginalImage();
    }
    
    return FutureBuilder<FilterResult>(
      future: _cameraService.applyFilterToImage(
        imagePath: widget.imagePath,
        filter: filterPreview.filter,
      ),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(
            child: CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(Colors.blue),
            ),
          );
        }
        
        if (snapshot.hasError || !snapshot.hasData || !snapshot.data!.success) {
          return _buildOriginalImage();
        }
        
        return Image.file(
          File(snapshot.data!.filteredPath),
          fit: BoxFit.cover,
          errorBuilder: (context, error, stackTrace) {
            return _buildOriginalImage();
          },
        );
      },
    );
  }

  Widget _buildOriginalImage() {
    return Image.file(
      File(widget.imagePath),
      fit: BoxFit.cover,
      errorBuilder: (context, error, stackTrace) {
        return Container(
          color: Colors.grey[800],
          child: const Center(
            child: Icon(
              Icons.image_not_supported,
              color: Colors.grey,
              size: 48,
            ),
          ),
        );
      },
    );
  }

  @override
  void dispose() {
    // Clean up temporary files when leaving the screen
    _cameraService.cleanupTempFiles();
    super.dispose();
  }
}