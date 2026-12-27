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
    final defaultBorderRadius = BorderRadius.circular(20);
    final defaultPadding = const EdgeInsets.all(20);
    final defaultMargin = const EdgeInsets.symmetric(horizontal: 16, vertical: 8);

    Widget cardContent = Container(
      padding: padding ?? defaultPadding,
      margin: margin ?? defaultMargin,
      decoration: BoxDecoration(
        color: showGradient ? null : (backgroundColor ?? theme.cardColor),
        gradient: showGradient
            ? LinearGradient(
                colors: gradientColors ??
                    [
                      theme.colorScheme.primary.withOpacity(0.1),
                      theme.colorScheme.secondary.withOpacity(0.05),
                    ],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              )
            : null,
        borderRadius: borderRadius ?? defaultBorderRadius,
        boxShadow: boxShadow ??
            [
              BoxShadow(
                color: theme.colorScheme.primary.withOpacity(0.08),
                blurRadius: 20,
                offset: const Offset(0, 8),
                spreadRadius: 0,
              ),
              BoxShadow(
                color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.04),
                blurRadius: 6,
                offset: const Offset(0, 2),
                spreadRadius: 0,
              ),
            ],
      ),
      child: child,
    );

    if (onTap != null) {
      return Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: borderRadius ?? defaultBorderRadius,
          child: cardContent,
        ),
      );
    }

    return cardContent;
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
    final defaultMargin = const EdgeInsets.symmetric(horizontal: 16, vertical: 8);

    Widget cardContent = Container(
      padding: padding ?? defaultPadding,
      margin: margin ?? defaultMargin,
      decoration: BoxDecoration(
        color: theme.colorScheme.surface.withOpacity(opacity),
        borderRadius: borderRadius ?? defaultBorderRadius,
        border: Border.all(
          color: theme.colorScheme.outline.withOpacity(0.2),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: theme.colorScheme.primary.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, 10),
            spreadRadius: 0,
          ),
        ],
      ),
      child: child,
    );

    if (onTap != null) {
      return Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: borderRadius ?? defaultBorderRadius,
          child: cardContent,
        ),
      );
    }

    return cardContent;
  }
}