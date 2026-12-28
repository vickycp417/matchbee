import 'package:flutter/material.dart';

class ModernCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final EdgeInsetsGeometry? margin;
  final Color? backgroundColor;
  final double? elevation;
  final BorderRadius? borderRadius;
  final List<BoxShadow>? boxShadow;
  final VoidCallback? onTap;
  final bool showGradient;
  final List<Color>? gradientColors;

  const ModernCard({
    super.key,
    required this.child,
    this.padding,
    this.margin,
    this.backgroundColor,
    this.elevation,
    this.borderRadius,
    this.boxShadow,
    this.onTap,
    this.showGradient = false,
    this.gradientColors,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final defaultBorderRadius = BorderRadius.circular(24);
    final defaultPadding = const EdgeInsets.all(20);
    final defaultMargin = const EdgeInsets.symmetric(
      horizontal: 16,
      vertical: 8,
    );

    final radius = borderRadius ?? defaultBorderRadius;
    final decoration = BoxDecoration(
      color: showGradient ? null : (backgroundColor ?? theme.cardColor),
      gradient:
          showGradient
              ? LinearGradient(
                colors:
                    gradientColors ??
                    [
                      theme.colorScheme.primary.withOpacity(0.1),
                      theme.colorScheme.secondary.withOpacity(0.05),
                    ],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              )
              : null,
      borderRadius: radius,
      border: Border.all(
        color: theme.colorScheme.outlineVariant.withValues(alpha: .65),
      ),
      boxShadow:
          boxShadow ??
          [
            BoxShadow(
              color: Colors.black.withValues(alpha: .045),
              blurRadius: 8 + (elevation ?? 1) * 2,
              offset: const Offset(0, 4),
            ),
          ],
    );

    if (onTap != null) {
      return Container(
        margin: margin ?? defaultMargin,
        child: Material(
          color: backgroundColor ?? theme.cardColor,
          borderRadius: radius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            borderRadius: radius,
            child: Ink(
              decoration: decoration,
              child: Padding(padding: padding ?? defaultPadding, child: child),
            ),
          ),
        ),
      );
    }

    return Container(
      margin: margin ?? defaultMargin,
      decoration: decoration,
      padding: padding ?? defaultPadding,
      child: child,
    );
  }
}

class ModernGlassCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final EdgeInsetsGeometry? margin;
  final double blur;
  final double opacity;
  final BorderRadius? borderRadius;
  final VoidCallback? onTap;

  const ModernGlassCard({
    super.key,
    required this.child,
    this.padding,
    this.margin,
    this.blur = 10,
    this.opacity = 0.1,
    this.borderRadius,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final defaultBorderRadius = BorderRadius.circular(24);
    final defaultPadding = const EdgeInsets.all(24);
    final defaultMargin = const EdgeInsets.symmetric(
      horizontal: 16,
      vertical: 8,
    );

    final radius = borderRadius ?? defaultBorderRadius;
    final decoration = BoxDecoration(
      color: theme.colorScheme.surface.withOpacity(opacity),
      borderRadius: radius,
      border: Border.all(
        color: theme.colorScheme.outline.withOpacity(0.2),
        width: 1,
      ),
      boxShadow: [
        BoxShadow(
          color: Colors.black.withValues(alpha: .045),
          blurRadius: 12,
          offset: const Offset(0, 4),
        ),
      ],
    );

    if (onTap != null) {
      return Container(
        margin: margin ?? defaultMargin,
        child: Material(
          color: theme.colorScheme.surface.withOpacity(opacity),
          borderRadius: radius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            borderRadius: radius,
            child: Ink(
              decoration: decoration,
              child: Padding(padding: padding ?? defaultPadding, child: child),
            ),
          ),
        ),
      );
    }

    return Container(
      margin: margin ?? defaultMargin,
      decoration: decoration,
      padding: padding ?? defaultPadding,
      child: child,
    );
  }
}
