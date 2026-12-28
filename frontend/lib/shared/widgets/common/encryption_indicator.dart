import 'package:flutter/material.dart';

enum EncryptionLevel {
  none,
  standard,
  enhanced,
  endToEnd,
}

class EncryptionIndicator extends StatelessWidget {
  final EncryptionLevel level;
  final bool isNinjaMode;
  final bool showLabel;
  final double size;

  const EncryptionIndicator({
    super.key,
    required this.level,
    this.isNinjaMode = false,
    this.showLabel = true,
    this.size = 16,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: showLabel ? 8 : 4,
        vertical: 4,
      ),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            _getEncryptionColor().withOpacity(0.2),
            _getEncryptionColor().withOpacity(0.1),
          ],
        ),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: _getEncryptionColor().withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            _getEncryptionIcon(),
            color: _getEncryptionColor(),
            size: size,
          ),
          if (showLabel) ...[
            const SizedBox(width: 4),
            Text(
              _getEncryptionLabel(),
              style: TextStyle(
                color: _getEncryptionColor(),
                fontSize: size * 0.75,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Color _getEncryptionColor() {
    switch (level) {
      case EncryptionLevel.none:
        return Colors.grey;
      case EncryptionLevel.standard:
        return Color(0xFF1D5145);
      case EncryptionLevel.enhanced:
        return Color(0xFFD8B46D);
      case EncryptionLevel.endToEnd:
        return isNinjaMode ? Color(0xFF1D5145) : Color(0xFF245E4E);
    }
  }

  IconData _getEncryptionIcon() {
    switch (level) {
      case EncryptionLevel.none:
        return Icons.lock_open;
      case EncryptionLevel.standard:
        return Icons.lock_outline;
      case EncryptionLevel.enhanced:
        return Icons.enhanced_encryption;
      case EncryptionLevel.endToEnd:
        return isNinjaMode ? Icons.security : Icons.verified_user;
    }
  }

  String _getEncryptionLabel() {
    switch (level) {
      case EncryptionLevel.none:
        return 'Unencrypted';
      case EncryptionLevel.standard:
        return 'Encrypted';
      case EncryptionLevel.enhanced:
        return 'Enhanced';
      case EncryptionLevel.endToEnd:
        return isNinjaMode ? 'Ninja Secure' : 'End-to-End';
    }
  }
}

class EncryptionStatusBanner extends StatelessWidget {
  final EncryptionLevel level;
  final bool isNinjaMode;
  final VoidCallback? onTap;

  const EncryptionStatusBanner({
    super.key,
    required this.level,
    this.isNinjaMode = false,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    if (level == EncryptionLevel.none) {
      return const SizedBox.shrink();
    }

    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [
              _getEncryptionColor().withOpacity(0.2),
              _getEncryptionColor().withOpacity(0.1),
            ],
          ),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: _getEncryptionColor().withOpacity(0.3),
            width: 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              _getEncryptionIcon(),
              color: _getEncryptionColor(),
              size: 16,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                _getEncryptionDescription(),
                style: TextStyle(
                  color: _getEncryptionColor(),
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
            if (onTap != null) ...[
              Icon(
                Icons.info_outline,
                color: _getEncryptionColor().withOpacity(0.7),
                size: 14,
              ),
            ],
          ],
        ),
      ),
    );
  }

  Color _getEncryptionColor() {
    switch (level) {
      case EncryptionLevel.none:
        return Colors.grey;
      case EncryptionLevel.standard:
        return Color(0xFF1D5145);
      case EncryptionLevel.enhanced:
        return Color(0xFFD8B46D);
      case EncryptionLevel.endToEnd:
        return isNinjaMode ? Color(0xFF1D5145) : Color(0xFF245E4E);
    }
  }

  IconData _getEncryptionIcon() {
    switch (level) {
      case EncryptionLevel.none:
        return Icons.lock_open;
      case EncryptionLevel.standard:
        return Icons.lock_outline;
      case EncryptionLevel.enhanced:
        return Icons.enhanced_encryption;
      case EncryptionLevel.endToEnd:
        return isNinjaMode ? Icons.security : Icons.verified_user;
    }
  }

  String _getEncryptionDescription() {
    switch (level) {
      case EncryptionLevel.none:
        return 'Messages are not encrypted';
      case EncryptionLevel.standard:
        return 'Messages are encrypted in transit';
      case EncryptionLevel.enhanced:
        return 'Messages use enhanced encryption';
      case EncryptionLevel.endToEnd:
        return isNinjaMode 
            ? 'Ninja mode: Maximum privacy protection'
            : 'End-to-end encrypted - Only you and recipient can read';
    }
  }
}