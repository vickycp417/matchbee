import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';


class CustomRangeSlider extends StatelessWidget {
  final String label;
  final RangeValues values;
  final double min;
  final double max;
  final ValueChanged<RangeValues> onChanged;
  final String? unit;

  const CustomRangeSlider({
    super.key,
    required this.label,
    required this.values,
    required this.min,
    required this.max,
    required this.onChanged,
    this.unit,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '$label: ${values.start.round()}${unit ?? ''} - ${values.end.round()}${unit ?? ''}',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: themeManager.primaryColor,
          ),
        ),
        RangeSlider(
          values: values,
          min: min,
          max: max,
          divisions: (max - min).toInt(),
          labels: RangeLabels(
            '${values.start.round()}${unit ?? ''}',
            '${values.end.round()}${unit ?? ''}',
          ),
          onChanged: onChanged,
          activeColor: themeManager.primaryColor,
          inactiveColor: themeManager.primaryColor.withValues(alpha: 0.2),
        ),
      ],
    );
  }
}
