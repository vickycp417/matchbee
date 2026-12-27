import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'dart:io';

import '../../../shared/models/dating_post_model.dart';
import '../../../core/services/dating_post_api_service.dart';

class CreatePostBottomSheet extends StatefulWidget {
  final VoidCallback? onPostCreated;

  const CreatePostBottomSheet({
    super.key,
    this.onPostCreated,
  });

  @override
  State<CreatePostBottomSheet> createState() => _CreatePostBottomSheetState();
}

class _CreatePostBottomSheetState extends State<CreatePostBottomSheet> {
  final DatingPostApiService _apiService = DatingPostApiService();
  final TextEditingController _captionController = TextEditingController();
  final TextEditingController _hashtagsController = TextEditingController();
  final TextEditingController _locationController = TextEditingController();
  final ImagePicker _imagePicker = ImagePicker();
  
  final List<File> _selectedMedia = [];
  String _selectedDateType = 'dinner';
  int _experienceRating = 5;
  String _selectedPartnerId = '';
  bool _isCreating = false;
  bool _isLoadingPartners = true;
  List<Map<String, dynamic>> _matchedPartners = [];

  final List<String> _dateTypes = [
    'dinner',
    'coffee',
    'adventure',
    'casual',
    'romantic',
    'drinks',
    'movie',
    'outdoor',
    'cultural',
    'sports'
  ];

  @override
  void initState() {
    super.initState();
    _loadMatchedPartners();
  }

  @override
  void dispose() {
    _captionController.dispose();
    _hashtagsController.dispose();
    _locationController.dispose();
    super.dispose();
  }

  Future<void> _loadMatchedPartners() async {
    try {
      setState(() {
        _isLoadingPartners = true;
      });
      
      final response = await _apiService.getMatchedPartners();
      final partners = response['partners'] as List;
      
      setState(() {
        _matchedPartners = partners.map((partner) => {
          'id': partner['id'] ?? '',
          'name': partner['name'] ?? 'Unknown',
          'profileUrl': partner['profileUrl'],
          'matchedAt': partner['matchedAt'],
          'mode': partner['mode'],
        }).toList();
        _isLoadingPartners = false;
      });
    } catch (e) {
      print('Error loading matched partners: $e');
      setState(() {
        _isLoadingPartners = false;
      });
      _showErrorSnackBar('Failed to load matched partners');
    }
  }

  Future<void> _pickMedia() async {
    if (_selectedMedia.length >= 5) {
      _showErrorSnackBar('Maximum 5 media files allowed');
      return;
    }

    showModalBottomSheet(
      context: context,
      backgroundColor: const Color(0xFF1a1a2e),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Select Media',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 20),
            
            ListTile(
              leading: const Icon(Icons.camera_alt, color: Color(0xFF00ffff)),
              title: const Text('Camera', style: TextStyle(color: Colors.white)),
              onTap: () {
                Navigator.pop(context);
                _pickFromCamera();
              },
            ),
            
            ListTile(
              leading: const Icon(Icons.photo_library, color: Color(0xFF00ffff)),
              title: const Text('Gallery', style: TextStyle(color: Colors.white)),
              onTap: () {
                Navigator.pop(context);
                _pickFromGallery();
              },
            ),
            
            ListTile(
              leading: const Icon(Icons.videocam, color: Color(0xFF00ffff)),
              title: const Text('Video', style: TextStyle(color: Colors.white)),
              onTap: () {
                Navigator.pop(context);
                _pickVideo();
              },
            ),
            
            SizedBox(height: MediaQuery.of(context).padding.bottom),
          ],
        ),
      ),
    );
  }

  Future<void> _pickFromCamera() async {
    try {
      final XFile? image = await _imagePicker.pickImage(
        source: ImageSource.camera,
        maxWidth: 1920,
        maxHeight: 1920,
        imageQuality: 85,
      );
      
      if (image != null) {
        setState(() {
          _selectedMedia.add(File(image.path));
        });
      }
    } catch (e) {
      print('Error picking from camera: $e');
      _showErrorSnackBar('Failed to take photo');
    }
  }

  Future<void> _pickFromGallery() async {
    try {
      final List<XFile> images = await _imagePicker.pickMultiImage(
        maxWidth: 1920,
        maxHeight: 1920,
        imageQuality: 85,
      );
      
      if (images.isNotEmpty) {
        setState(() {
          for (var image in images) {
            if (_selectedMedia.length < 5) {
              _selectedMedia.add(File(image.path));
            }
          }
        });
      }
    } catch (e) {
      print('Error picking from gallery: $e');
      _showErrorSnackBar('Failed to pick images');
    }
  }

  Future<void> _pickVideo() async {
    try {
      final XFile? video = await _imagePicker.pickVideo(
        source: ImageSource.gallery,
        maxDuration: const Duration(minutes: 5),
      );
      
      if (video != null) {
        setState(() {
          _selectedMedia.add(File(video.path));
        });
      }
    } catch (e) {
      print('Error picking video: $e');
      _showErrorSnackBar('Failed to pick video');
    }
  }

  void _removeMedia(int index) {
    setState(() {
      _selectedMedia.removeAt(index);
    });
  }

  Future<void> _createPost() async {
    if (_captionController.text.trim().isEmpty) {
      _showErrorSnackBar('Please add a caption');
      return;
    }

    if (_selectedMedia.isEmpty) {
      _showErrorSnackBar('Please add at least one photo or video');
      return;
    }

    if (_selectedPartnerId.isEmpty) {
      _showErrorSnackBar('Please select your date partner');
      return;
    }

    setState(() {
      _isCreating = true;
    });

    try {
      // Parse hashtags
      final hashtags = _hashtagsController.text
          .split(' ')
          .where((tag) => tag.trim().isNotEmpty)
          .map((tag) => tag.replaceAll('#', '').trim())
          .toList();

      // Create location object if provided
      DatingLocation? location;
      if (_locationController.text.trim().isNotEmpty) {
        location = DatingLocation(
          name: _locationController.text.trim(),
          coordinates: [0.0, 0.0], // In real app, use geolocation
        );
      }

      await _apiService.createDatingPost(
        partnerId: _selectedPartnerId,
        caption: _captionController.text.trim(),
        dateType: _selectedDateType,
        experienceRating: _experienceRating,
        mediaFiles: _selectedMedia,
        hashtags: hashtags,
        location: location,
      );

      if (mounted) {
        Navigator.pop(context);
        widget.onPostCreated?.call();
        
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Dating post created successfully!'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      print('Error creating post: $e');
      _showErrorSnackBar('Failed to create post: ${e.toString()}');
    } finally {
      setState(() {
        _isCreating = false;
      });
    }
  }

  void _showErrorSnackBar(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Colors.red,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.9,
      decoration: const BoxDecoration(
        color: Color(0xFF1a1a2e),
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      child: Column(
        children: [
          _buildHeader(),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildPartnerSelection(),
                  const SizedBox(height: 20),
                  _buildDateTypeSelection(),
                  const SizedBox(height: 20),
                  _buildRatingSelection(),
                  const SizedBox(height: 20),
                  _buildMediaSection(),
                  const SizedBox(height: 20),
                  _buildCaptionInput(),
                  const SizedBox(height: 20),
                  _buildHashtagsInput(),
                  const SizedBox(height: 20),
                  _buildLocationInput(),
                  const SizedBox(height: 30),
                  _buildCreateButton(),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHeader() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: const BoxDecoration(
        border: Border(
          bottom: BorderSide(
            color: Color(0xFF00ffff),
            width: 0.5,
          ),
        ),
      ),
      child: Row(
        children: [
          GestureDetector(
            onTap: () => Navigator.pop(context),
            child: const Icon(
              Icons.close,
              color: Color(0xFF9CABBA),
              size: 24,
            ),
          ),
          const SizedBox(width: 16),
          const Expanded(
            child: Text(
              'Create Dating Post',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
          if (_isCreating)
            const SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildPartnerSelection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Text(
              'Select Your Date Partner',
              style: TextStyle(
                color: Colors.white,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            const Spacer(),
            if (_isLoadingPartners)
              const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
                ),
              ),
          ],
        ),
        const SizedBox(height: 12),
        
        if (_isLoadingPartners)
          Container(
            height: 56,
            decoration: BoxDecoration(
              border: Border.all(color: const Color(0xFF00ffff).withOpacity(0.3)),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Center(
              child: Text(
                'Loading matched partners...',
                style: TextStyle(color: Color(0xFF9CABBA)),
              ),
            ),
          )
        else if (_matchedPartners.isEmpty)
          Container(
            height: 56,
            decoration: BoxDecoration(
              border: Border.all(color: const Color(0xFF00ffff).withOpacity(0.3)),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Center(
              child: Text(
                'No matched partners found',
                style: TextStyle(color: Color(0xFF9CABBA)),
              ),
            ),
          )
        else
          Container(
            decoration: BoxDecoration(
              border: Border.all(color: const Color(0xFF00ffff).withOpacity(0.3)),
              borderRadius: BorderRadius.circular(12),
            ),
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                value: _selectedPartnerId.isEmpty ? null : _selectedPartnerId,
                hint: const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 16),
                  child: Text(
                    'Choose partner...',
                    style: TextStyle(color: Color(0xFF9CABBA)),
                  ),
                ),
                isExpanded: true,
                dropdownColor: const Color(0xFF1a1a2e),
                style: const TextStyle(color: Colors.white),
                items: _matchedPartners.map((partner) {
                  return DropdownMenuItem<String>(
                    value: partner['id'],
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Row(
                        children: [
                          CircleAvatar(
                            radius: 16,
                            backgroundImage: partner['profileUrl'] != null
                                ? NetworkImage(partner['profileUrl']!)
                                : null,
                            backgroundColor: const Color(0xFF00ffff).withOpacity(0.2),
                            child: partner['profileUrl'] == null
                                ? Text(
                                    partner['name'].substring(0, 1).toUpperCase(),
                                    style: const TextStyle(
                                      color: Color(0xFF00ffff),
                                      fontWeight: FontWeight.bold,
                                      fontSize: 12,
                                    ),
                                  )
                                : null,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  partner['name'],
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                                if (partner['mode'] != null)
                                  Text(
                                    'Mode: ${partner['mode']}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Color(0xFF9CABBA),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
                onChanged: (value) {
                  setState(() {
                    _selectedPartnerId = value ?? '';
                  });
                },
              ),
            ),
          ),
          
        if (_matchedPartners.isNotEmpty) ...[
          const SizedBox(height: 8),
          Row(
            children: [
              Icon(
                Icons.info_outline,
                size: 14,
                color: const Color(0xFF9CABBA).withOpacity(0.7),
              ),
              const SizedBox(width: 4),
              Text(
                '${_matchedPartners.length} matched partner${_matchedPartners.length != 1 ? 's' : ''} available',
                style: TextStyle(
                  fontSize: 12,
                  color: const Color(0xFF9CABBA).withOpacity(0.7),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _buildDateTypeSelection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Date Type',
          style: TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: _dateTypes.map((type) {
            final isSelected = _selectedDateType == type;
            return GestureDetector(
              onTap: () {
                setState(() {
                  _selectedDateType = type;
                });
              },
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: BoxDecoration(
                  color: isSelected
                      ? const Color(0xFF00ffff).withOpacity(0.2)
                      : const Color(0xFF0f3460),
                  borderRadius: BorderRadius.circular(20),
                  border: isSelected
                      ? Border.all(color: const Color(0xFF00ffff))
                      : null,
                ),
                child: Text(
                  type.toUpperCase(),
                  style: TextStyle(
                    color: isSelected
                        ? const Color(0xFF00ffff)
                        : const Color(0xFF9CABBA),
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildRatingSelection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Rate Your Experience',
          style: TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: List.generate(5, (index) {
            final rating = index + 1;
            return GestureDetector(
              onTap: () {
                setState(() {
                  _experienceRating = rating;
                });
              },
              child: Padding(
                padding: const EdgeInsets.only(right: 8),
                child: Icon(
                  rating <= _experienceRating
                      ? Icons.star
                      : Icons.star_border,
                  color: rating <= _experienceRating
                      ? Colors.amber
                      : const Color(0xFF9CABBA),
                  size: 32,
                ),
              ),
            );
          }),
        ),
      ],
    );
  }

  Widget _buildMediaSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Text(
              'Photos & Videos',
              style: TextStyle(
                color: Colors.white,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            const Spacer(),
            Text(
              '${_selectedMedia.length}/5',
              style: const TextStyle(
                color: Color(0xFF9CABBA),
                fontSize: 14,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        
        // Media grid
        if (_selectedMedia.isNotEmpty) ...[
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 3,
              crossAxisSpacing: 8,
              mainAxisSpacing: 8,
            ),
            itemCount: _selectedMedia.length,
            itemBuilder: (context, index) {
              return Stack(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: Image.file(
                      _selectedMedia[index],
                      fit: BoxFit.cover,
                      width: double.infinity,
                      height: double.infinity,
                    ),
                  ),
                  Positioned(
                    top: 4,
                    right: 4,
                    child: GestureDetector(
                      onTap: () => _removeMedia(index),
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        decoration: const BoxDecoration(
                          color: Colors.red,
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.close,
                          color: Colors.white,
                          size: 16,
                        ),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 12),
        ],
        
        // Add media button
        GestureDetector(
          onTap: _pickMedia,
          child: Container(
            height: 100,
            decoration: BoxDecoration(
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                style: BorderStyle.solid,
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    Icons.add_photo_alternate,
                    color: Color(0xFF00ffff),
                    size: 32,
                  ),
                  SizedBox(height: 8),
                  Text(
                    'Add Photos/Videos',
                    style: TextStyle(
                      color: Color(0xFF00ffff),
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildCaptionInput() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Caption',
          style: TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _captionController,
          style: const TextStyle(color: Colors.white),
          maxLines: 4,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            hintText: 'Share your amazing date experience...',
            hintStyle: const TextStyle(color: Color(0xFF9CABBA)),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(
                color: const Color(0xFF00ffff).withOpacity(0.3),
              ),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(
                color: const Color(0xFF00ffff).withOpacity(0.3),
              ),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: Color(0xFF00ffff)),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildHashtagsInput() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Hashtags',
          style: TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _hashtagsController,
          style: const TextStyle(color: Colors.white),
          decoration: InputDecoration(
            hintText: '#romantic #firstdate #amazing',
            hintStyle: const TextStyle(color: Color(0xFF9CABBA)),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(
                color: const Color(0xFF00ffff).withOpacity(0.3),
              ),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(
                color: const Color(0xFF00ffff).withOpacity(0.3),
              ),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: Color(0xFF00ffff)),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildLocationInput() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Location (Optional)',
          style: TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _locationController,
          style: const TextStyle(color: Colors.white),
          decoration: InputDecoration(
            hintText: 'Where did you go?',
            hintStyle: const TextStyle(color: Color(0xFF9CABBA)),
            prefixIcon: const Icon(
              Icons.location_on,
              color: Color(0xFF00ffff),
            ),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(
                color: const Color(0xFF00ffff).withOpacity(0.3),
              ),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(
                color: const Color(0xFF00ffff).withOpacity(0.3),
              ),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: Color(0xFF00ffff)),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildCreateButton() {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton(
        onPressed: _isCreating ? null : _createPost,
        style: ElevatedButton.styleFrom(
          backgroundColor: const Color(0xFF00ffff),
          foregroundColor: const Color(0xFF1a1a2e),
          padding: const EdgeInsets.symmetric(vertical: 16),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
        child: _isCreating
            ? const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF1a1a2e)),
                ),
              )
            : const Text(
                'Create Post',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                ),
              ),
      ),
    );
  }
}