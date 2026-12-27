import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';


class LifestyleEditDialog extends StatefulWidget {
  final Map<String, String> currentValues;
  final ThemeManager themeManager;
  final Function(Map<String, dynamic>) onSave;

  const LifestyleEditDialog({
    super.key,
    required this.currentValues,
    required this.themeManager,
    required this.onSave,
  });

  @override
  State<LifestyleEditDialog> createState() => _LifestyleEditDialogState();
}

class _LifestyleEditDialogState extends State<LifestyleEditDialog> {
  // Use ordered list to ensure consistent display order
  final List<Map<String, dynamic>> _orderedOptions = [
    {
      'key': 'exercise',
      'title': 'Exercise?',
      'options': [
        'I do',
        'Not into it',
        'Rarely',
        'Only if running from a bear',
        'Depends on my mood',
      ],
    },
    {
      'key': 'drinking',
      'title': 'Drinking?',
      'options': [
        'Cheers!',
        'Not my thing',
        'Socially',
        'Only on weekends',
        'Only if it\'s free',
      ],
    },
    {
      'key': 'smoking',
      'title': 'Smoking?',
      'options': [
        'Nope',
        'Occasionally',
        'Only at parties',
        'Only when my food is on fire',
        'Trying to quit',
      ],
    },
  ];

  late Map<String, String> _selected;

  @override
  void initState() {
    super.initState();
    _selected = Map.from(widget.currentValues);
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: widget.themeManager.cardColor,
      title: Text(
        'Edit Lifestyle',
        style: TextStyle(color: widget.themeManager.textColor),
      ),
      content: SizedBox(
        width: double.maxFinite,
        height: MediaQuery.of(context).size.height * 0.6, // Limit height
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: _orderedOptions.map((optionGroup) {
              final key = optionGroup['key'] as String;
              final title = optionGroup['title'] as String;
              final options = optionGroup['options'] as List<String>;

              return Container(
                margin: const EdgeInsets.only(bottom: 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                        color: widget.themeManager.textColor,
                      ),
                    ),
                    const SizedBox(height: 12),
                    // Use Column with proper spacing for consistent alignment
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: options.map((option) {
                        final isSelected = _selected[key] == option;
                        return Container(
                          width: double.infinity,
                          margin: const EdgeInsets.only(bottom: 8),
                          child: GestureDetector(
                            onTap: () => setState(() => _selected[key] = option),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 12,
                              ),
                              decoration: BoxDecoration(
                                color: isSelected
                                    ? widget.themeManager.primaryColor.withValues(alpha: 0.15)
                                    : widget.themeManager.backgroundColor,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: isSelected
                                      ? widget.themeManager.primaryColor
                                      : widget.themeManager.primaryColor.withValues(alpha: 0.2),
                                  width: isSelected ? 2 : 1,
                                ),
                              ),
                              child: Text(
                                option,
                                style: TextStyle(
                                  color: isSelected
                                      ? widget.themeManager.primaryColor
                                      : widget.themeManager.textColor,
                                  fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                                  fontSize: 14,
                                ),
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                  ],
                ),
              );
            }).toList(),
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(
            'Cancel',
            style: TextStyle(
              color: widget.themeManager.textColor.withValues(alpha: 0.7),
            ),
          ),
        ),
        ElevatedButton(
          onPressed: () {
            widget.onSave(_selected.cast<String, dynamic>());
            Navigator.pop(context);
          },
          style: ElevatedButton.styleFrom(
            backgroundColor: widget.themeManager.primaryColor,
          ),
          child: const Text('Save'),
        ),
      ],
    );
  }
}
