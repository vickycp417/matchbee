import 'dart:convert';
import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';


class BioEditSheet extends StatefulWidget {
  final String currentBio;
  final ThemeManager themeManager;
  final Function(String) onSave;

  const BioEditSheet({
    super.key,
    required this.currentBio,
    required this.themeManager,
    required this.onSave,
  });

  @override
  State<BioEditSheet> createState() => _BioEditSheetState();
}

class _BioEditSheetState extends State<BioEditSheet> {
  late TextEditingController _bioController;
  List<String> _correctedBios = [];
  List<String> _generatedBios = [];
  List<String> _searchSuggestions = [];
  final List<String> _selectedInterests = [];
  bool _isCorrecting = false;
  bool _isGenerating = false;
  final _interestSearchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _bioController = TextEditingController(text: widget.currentBio);
  }

  @override
  void dispose() {
    _bioController.dispose();
    _interestSearchController.dispose();
    super.dispose();
  }

  Future<void> _correctBio() async {
    final bio = _bioController.text.trim();
    if (bio.isEmpty) return;
    setState(() {
      _isCorrecting = true;
      _correctedBios = [];
    });
    try {
      final response = await ApiService().post('/api/interests/correct-bio', {
        'bio': bio,
      });
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        setState(() {
          _correctedBios = List<String>.from(data['correctedBio']);
        });
      }
    } catch (e) {
      // Handle error silently
    }
    setState(() => _isCorrecting = false);
  }

  Future<void> _generateBio() async {
    if (_selectedInterests.isEmpty) return;
    setState(() {
      _isGenerating = true;
      _generatedBios = [];
    });
    try {
      final response = await ApiService().post('/api/interests/generate-bio', {
        'interests': _selectedInterests,
      });
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        setState(() {
          _generatedBios = List<String>.from(data['bios']);
        });
      }
    } catch (e) {
      // Handle error silently
    }
    setState(() => _isGenerating = false);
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
        padding: EdgeInsets.only(
          left: 20,
          right: 20,
          top: 20,
          bottom: MediaQuery.of(context).viewInsets.bottom + 20,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Text(
                  'Edit Bio',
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
            Expanded(
              child: SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    TextFormField(
                      controller: _bioController,
                      maxLines: 4,
                      decoration: InputDecoration(
                        labelText: 'Tell us about yourself',
                        hintText: 'I love fishing, hiking, and good coffee...',
                        prefixIcon: const Icon(Icons.edit),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        suffixIcon: IconButton(
                          icon: Icon(
                            Icons.auto_fix_high,
                            color: widget.themeManager.primaryColor,
                          ),
                          tooltip: 'AI Correct',
                          onPressed: _isCorrecting ? null : _correctBio,
                        ),
                      ),
                      style: TextStyle(color: widget.themeManager.textColor),
                    ),
                    const SizedBox(height: 16),
                    if (_isCorrecting) const Center(child: CircularProgressIndicator()),
                    if (_correctedBios.isNotEmpty) ...[
                      Text(
                        'AI Suggestions:',
                        style: TextStyle(
                          color: widget.themeManager.primaryColor,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),
                      ..._correctedBios.map(
                        (bio) => Card(
                          color: widget.themeManager.cardColor,
                          margin: const EdgeInsets.symmetric(vertical: 4),
                          child: ListTile(
                            title: Text(
                              bio,
                              style: TextStyle(color: widget.themeManager.textColor),
                            ),
                            trailing: IconButton(
                              icon: Icon(
                                Icons.check,
                                color: widget.themeManager.primaryColor,
                              ),
                              onPressed: () {
                                setState(() {
                                  _bioController.text = bio;
                                  _correctedBios = [];
                                });
                              },
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                    Divider(
                      color: widget.themeManager.primaryColor.withValues(alpha: 0.2),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Or generate a bio from your interests',
                      style: TextStyle(
                        color: widget.themeManager.primaryColor,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _interestSearchController,
                      decoration: InputDecoration(
                        labelText: 'Search interests',
                        prefixIcon: Icon(
                          Icons.search,
                          color: widget.themeManager.primaryColor,
                        ),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      style: TextStyle(color: widget.themeManager.textColor),
                      onChanged: _fetchSearchSuggestions,
                    ),
                    if (_searchSuggestions.isNotEmpty)
                      Container(
                        margin: const EdgeInsets.only(top: 8),
                        constraints: const BoxConstraints(maxHeight: 120),
                        decoration: BoxDecoration(
                          color: widget.themeManager.backgroundColor,
                          border: Border.all(
                            color: widget.themeManager.primaryColor.withValues(alpha: 0.2),
                          ),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: ListView.builder(
                          shrinkWrap: true,
                          itemCount: _searchSuggestions.length,
                          itemBuilder: (context, index) {
                            final suggestion = _searchSuggestions[index];
                            final alreadySelected = _selectedInterests.contains(suggestion);
                            return ListTile(
                              title: Text(
                                suggestion,
                                style: TextStyle(
                                  color: alreadySelected
                                      ? widget.themeManager.primaryColor
                                      : widget.themeManager.textColor,
                                  fontWeight: alreadySelected ? FontWeight.bold : FontWeight.normal,
                                ),
                              ),
                              trailing: alreadySelected
                                  ? Icon(
                                      Icons.check,
                                      color: widget.themeManager.primaryColor,
                                    )
                                  : null,
                              onTap: () {
                                setState(() {
                                  if (!alreadySelected) {
                                    _selectedInterests.add(suggestion);
                                  }
                                  _interestSearchController.clear();
                                  _searchSuggestions = [];
                                });
                              },
                            );
                          },
                        ),
                      ),
                    if (_selectedInterests.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: _selectedInterests.map((interest) {
                          return Chip(
                            label: Text(interest),
                            backgroundColor: widget.themeManager.primaryColor.withValues(alpha: 0.15),
                            deleteIcon: Icon(
                              Icons.close,
                              color: widget.themeManager.primaryColor,
                            ),
                            onDeleted: () => setState(() => _selectedInterests.remove(interest)),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 8),
                      Align(
                        alignment: Alignment.centerRight,
                        child: ElevatedButton.icon(
                          onPressed: _isGenerating || _selectedInterests.isEmpty ? null : _generateBio,
                          icon: const Icon(Icons.auto_awesome, color: Colors.white),
                          label: const Text('Generate Bio'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: widget.themeManager.primaryColor,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        ),
                      ),
                    ],
                    if (_isGenerating) const Center(child: CircularProgressIndicator()),
                    if (_generatedBios.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(
                        'AI Generated Bios:',
                        style: TextStyle(
                          color: widget.themeManager.primaryColor,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),
                      ..._generatedBios.map(
                        (bio) => Card(
                          color: widget.themeManager.backgroundColor,
                          margin: const EdgeInsets.symmetric(vertical: 4),
                          child: ListTile(
                            title: Text(
                              bio,
                              style: TextStyle(color: widget.themeManager.textColor),
                            ),
                            trailing: IconButton(
                              icon: Icon(
                                Icons.check,
                                color: widget.themeManager.primaryColor,
                              ),
                              onPressed: () {
                                setState(() {
                                  _bioController.text = bio;
                                  _generatedBios = [];
                                });
                              },
                            ),
                          ),
                        ),
                      ),
                    ],
                  ],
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
                      widget.onSave(_bioController.text);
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
