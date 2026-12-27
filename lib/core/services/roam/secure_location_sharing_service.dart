import 'dart:convert';
import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/roam/location_sharing_models.dart';

/// Service for secure location sharing between users
class SecureLocationSharingService {
  static final SecureLocationSharingService _instance =
      SecureLocationSharingService._internal();
  factory SecureLocationSharingService() => _instance;
  SecureLocationSharingService._internal();
}
