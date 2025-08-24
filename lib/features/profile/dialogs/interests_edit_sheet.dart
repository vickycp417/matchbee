import 'dart:convert';
import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';


class InterestsEditSheet extends StatefulWidget {
  final List<String> currentInterests;
  final ThemeManager themeManager;
  final Function(List<String>) onSave;

  const InterestsEditSheet({
    super.key,
    required this.currentInterests,
    required this.themeManager,
    required this.onSave,
  });

  @override
  State<InterestsEditSheet> createState() => _InterestsEditSheetState();
}

class _InterestsEditSheetState extends State<InterestsEditSheet> {
  final Set<String> _selectedInterests = {};
  final _searchController = TextEditingController();
  List<String> _searchSuggestions = [];
  final List<String> _popularInterests = [
    'Fishing',
    'Hiking',
    'Music',
    'Reading',
    'Travel',
    'Cooking',
    'Photography',
    'Sports',
    'Movies',
    'Art',
    'Fitness',
    'Gaming',
    'Gardening',
    'Dogs',
    'Cats',
    'Coffee',
    'Wine',
    'Beach',
    'Mountains',
    'Comedy',
  ];

  @override
  void initState() {
    super.initState();
    _selectedInterests.addAll(widget.currentInterests);
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _fetchSearchSuggestions(String prefix) async {
    if (prefix.isEmpty) {
      setState(() => _searchSuggestions = []);
      return;
    }
    try {
      final response = await ApiService().get(
        '/api/interests/search?prefix=$prefix',
      );
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        setState(() {
          _searchSuggestions = List<String>.from(data['suggestions']);
        });
      }
    } catch (e) {
      // Handle error silently
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.9,
      decoration: BoxDecoration(
        color: widget.themeManager.cardColor,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(
                  'Edit Interests',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                    color: widget.themeManager.textColor,
                  ),
                ),
                const Spacer(),
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  icon: Icon(Icons.close, color: widget.themeManager.textColor),
                ),
              ],
            ),
            const SizedBox(height: 20),
            TextField(
              controller: _searchController,
              decoration: InputDecoration(
                hintText: 'Search or add custom interests...',
                prefixIcon: const Icon(Icons.search),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              style: TextStyle(color: widget.themeManager.textColor),
              onChanged: _fetchSearchSuggestions,
              onSubmitted: (value) {
                if (value.isNotEmpty && !_selectedInterests.contains(value)) {
                  setState(() => _selectedInterests.add(value));
                  _searchController.clear();
                }
              },
            ),
            const SizedBox(height: 16),
            if (_searchSuggestions.isNotEmpty)
              Container(
                margin: const EdgeInsets.only(bottom: 16),
                constraints: const BoxConstraints(maxHeight: 120),
                decoration: BoxDecoration(
                  color: widget.themeManager.backgroundColor,
                  border: Border.all(
                    color: widget.themeManager.primaryColor.withOpacity(0.2),
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: _searchSuggestions.length,
                  itemBuilder: (context, index) {
                    final suggestion = _searchSuggestions[index];
                    return ListTile(
                      title: Text(
                        suggestion,
                        style: TextStyle(color: widget.themeManager.textColor),
                      ),
                      onTap: () {
                        if (_selectedInterests.length < 10 &&
                            !_selectedInterests.contains(suggestion)) {
                          setState(() {
                            _selectedInterests.add(suggestion);
                            _searchController.clear();
                            _searchSuggestions = [];
                          });
                        }
                      },
                    );
                  },
                ),
              ),
            if (_selectedInterests.isNotEmpty) ...[
              Text(
                'Selected (${_selectedInterests.length}/10):',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: widget.themeManager.primaryColor,
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _selectedInterests.map((interest) {
                  return Chip(
                    label: Text(interest),
                    backgroundColor: widget.themeManager.primaryColor.withOpacity(0.15),
                    deleteIcon: Icon(
                      Icons.close,
                      color: widget.themeManager.primaryColor,
                      size: 18,
                    ),
                    onDeleted: () => setState(() => _selectedInterests.remove(interest)),
                  );
                }).toList(),
              ),
              const SizedBox(height: 16),
            ],
            Text(
              'Popular interests:',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: widget.themeManager.textColor,
              ),
            ),
            const SizedBox(height: 12),
            Expanded(
              child: SingleChildScrollView(
                child: Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _popularInterests.map((interest) {
                    final isSelected = _selectedInterests.contains(interest);
                    return GestureDetector(
                      onTap: () {
                        setState(() {
                          if (isSelected) {
                            _selectedInterests.remove(interest);
                          } else if (_selectedInterests.length < 10) {
                            _selectedInterests.add(interest);
                          }
                        });
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? widget.themeManager.primaryColor.withOpacity(0.15)
                              : widget.themeManager.backgroundColor,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: isSelected
                                ? widget.themeManager.primaryColor
                                : Colors.transparent,
                            width: 2,
                          ),
                        ),
                        child: Text(
                          interest,
                          style: TextStyle(
                            color: isSelected
                                ? widget.themeManager.primaryColor
                                : widget.themeManager.textColor,
                            fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.pop(context),
                    child: Text(
                      'Cancel',
                      style: TextStyle(color: widget.themeManager.textColor),
                    ),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: ElevatedButton(
                    onPressed: () {
                      widget.onSave(_selectedInterests.toList());
                      Navigator.pop(context);
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: widget.themeManager.primaryColor,
                    ),
                    child: const Text('Save'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
