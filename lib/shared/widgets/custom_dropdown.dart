import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

class CustomDropdown extends StatelessWidget {
  final String label;
  final List<String> options;
  final String? value;
  final ValueChanged<String?> onChanged;
  final String? hint;
  final IconData? icon;

  const CustomDropdown({
    super.key,
    required this.label,
    required this.options,
    required this.onChanged,
    this.value,
    this.hint,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    // Only use the value if it exists in the options list
    final validValue = value != null && options.contains(value) ? value : null;

    return SizedBox(
      width: double.infinity,
      child: DropdownButtonFormField<String>(
        value: validValue,
        items: options.map((option) {
          return DropdownMenuItem(
            value: option,
            child: Text(
              option,
              overflow: TextOverflow.ellipsis,
            ),
          );
        }).toList(),
        onChanged: onChanged,
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          prefixIcon: icon != null ? Icon(icon, color: themeManager.primaryColor) : null,
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
            borderSide: BorderSide(color: themeManager.primaryColor, width: 2),
          ),
          filled: true,
          fillColor: themeManager.cardColor,
          labelStyle: TextStyle(
            color: themeManager.textColor.withValues(alpha: 0.7),
          ),
          isDense: true,
          contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
        ),
        dropdownColor: themeManager.cardColor,
        style: TextStyle(color: themeManager.textColor),
        isExpanded: true,
      ),
    );
  }
}
