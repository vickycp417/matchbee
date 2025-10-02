import 'package:flutter/material.dart';
import '../../../core/theme/theme_manager.dart';
import '../../../features/profile/dialogs/location_search_dialog.dart';
import '../../../features/profile/dialogs/interests_edit_sheet.dart';
import '../../../features/profile/dialogs/lifestyle_edit_dialog.dart';
import '../../../features/profile/dialogs/bio_edit_sheet.dart';

class ProfileEditDialogs {
  static void editBio(
    BuildContext context,
    String currentBio,
    ThemeManager themeManager,
    Function(String) onSave,
  ) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => BioEditSheet(
        currentBio: currentBio,
        themeManager: themeManager,
        onSave: onSave,
      ),
    );
  }

  static void editBasicInfo(
    BuildContext context,
    String field,
    String currentValue,
    ThemeManager themeManager,
    Function(Map<String, dynamic>) onSave,
  ) {
    // Special handling for location field
    if (field == 'hometown') {
      showDialog(
        context: context,
        builder: (context) => LocationSearchDialog(
          currentLocation: currentValue,
          themeManager: themeManager,
          onLocationSelected: (location) {
            onSave({field: location});
          },
        ),
      );
      return;
    }

    final controller = TextEditingController(text: currentValue);

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: themeManager.cardColor,
        title: Text(
          'Edit ${field.toUpperCase()}',
          style: TextStyle(color: themeManager.textColor),
        ),
        content: TextField(
          controller: controller,
          keyboardType: field == 'height' || field == 'weight'
              ? TextInputType.number
              : TextInputType.text,
          decoration: InputDecoration(
            labelText: field.toUpperCase(),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
            ),
            suffixText: field == 'height'
                ? 'cm'
                : field == 'weight'
                    ? 'kg'
                    : null,
          ),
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
              onSave({field: controller.text});
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
            ),
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  static void editInterests(
    BuildContext context,
    List currentInterests,
    ThemeManager themeManager,
    Function(List<String>) onSave,
  ) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => InterestsEditSheet(
        currentInterests: currentInterests.cast<String>(),
        themeManager: themeManager,
        onSave: onSave,
      ),
    );
  }

  static void editLookingFor(
    BuildContext context,
    dynamic currentValue,
    ThemeManager themeManager,
    Function(List<String>) onSave,
  ) {
    final lookingForOptions = [
      'Life partner',
      'Something casual',
      'Just friends',
      'One night adventure',
      'Intimacy',
      'Partner in crime',
      'Someone to share memes with',
    ];

    Set<String> selectedOptions = {};
    if (currentValue is List) {
      selectedOptions = currentValue.cast<String>().toSet();
    } else if (currentValue is String) {
      selectedOptions = {currentValue};
    }

    showDialog(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          backgroundColor: themeManager.cardColor,
          title: Text(
            'Edit Looking For',
            style: TextStyle(color: themeManager.textColor),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: lookingForOptions.map((option) {
              final isSelected = selectedOptions.contains(option);
              return CheckboxListTile(
                title: Text(
                  option,
                  style: TextStyle(color: themeManager.textColor),
                ),
                value: isSelected,
                onChanged: (value) {
                  setState(() {
                    if (value == true) {
                      selectedOptions.add(option);
                    } else {
                      selectedOptions.remove(option);
                    }
                  });
                },
                activeColor: themeManager.primaryColor,
              );
            }).toList(),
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
                onSave(selectedOptions.toList());
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: themeManager.primaryColor,
              ),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
  }

  static void editLifestyle(
    BuildContext context,
    Map<String, String> currentValues,
    ThemeManager themeManager,
    Function(Map<String, dynamic>) onSave,
  ) {
    showDialog(
      context: context,
      builder: (context) => LifestyleEditDialog(
        currentValues: currentValues,
        themeManager: themeManager,
        onSave: (updates) => onSave(updates.cast<String, dynamic>()),
      ),
    );
  }

  static void editDropdownField(
    BuildContext context,
    String field,
    String? currentValue,
    List<String> options,
    ThemeManager themeManager,
    Function(Map<String, dynamic>) onSave,
  ) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: themeManager.cardColor,
        title: Text(
          'Edit ${field.toUpperCase()}',
          style: TextStyle(color: themeManager.textColor),
        ),
        content: SizedBox(
          width: double.maxFinite,
          height: MediaQuery.of(context).size.height * 0.6,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: options.map((option) {
                final isSelected = currentValue == option;
                return Container(
                  margin: const EdgeInsets.symmetric(vertical: 2),
                  child: ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                    title: Text(
                      option,
                      style: TextStyle(
                        color: isSelected
                            ? themeManager.primaryColor
                            : themeManager.textColor,
                        fontWeight: isSelected
                            ? FontWeight.bold
                            : FontWeight.normal,
                        fontSize: 14,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    leading: Radio<String>(
                      value: option,
                      groupValue: currentValue,
                      onChanged: (value) {
                        Navigator.pop(context);
                        onSave({field: value});
                      },
                      activeColor: themeManager.primaryColor,
                    ),
                    onTap: () {
                      Navigator.pop(context);
                      onSave({field: option});
                    },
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
                color: themeManager.textColor.withOpacity(0.7),
              ),
            ),
          ),
        ],
      ),
    );
  }

  static void editAboutMeField(
    BuildContext context,
    Map<String, dynamic> item,
    ThemeManager themeManager,
    Function(Map<String, dynamic>) onSave,
  ) {
    final label = item['label'] as String;
    final currentValue = item['value'] as String;

    // Define field mappings and options
    final fieldMappings = {
      'Gender': 'gender',
      'Height': 'height',
      'Education': 'education',
      'Job': 'job',
      'Weight': 'weight',
      'Kids': 'kids',
      'Zodiac': 'zodiac',
      'Religion': 'religion',
    };

    final dropdownOptions = {
      'Gender': ['Male', 'Female', 'Non-binary', 'Prefer not to say'],
    };

    final field = fieldMappings[label];
    if (field == null) return;

    if (dropdownOptions.containsKey(label)) {
      editDropdownField(
        context,
        field,
        currentValue == 'N/A' ? null : currentValue,
        dropdownOptions[label]!,
        themeManager,
        onSave,
      );
    } else {
      editBasicInfo(
        context,
        field,
        currentValue == 'N/A'
            ? ''
            : currentValue.replaceAll(' cm', '').replaceAll(' kg', ''),
        themeManager,
        onSave,
      );
    }
  }
}