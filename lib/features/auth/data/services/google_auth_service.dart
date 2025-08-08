import 'dart:developer' as developer;

import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:matchgpt/features/auth/data/services/auth_api_service.dart';

class GoogleAuthService {
  static final GoogleAuthService _instance = GoogleAuthService._internal();
  factory GoogleAuthService() => _instance;
  GoogleAuthService._internal();

  final GoogleSignIn _googleSignIn = GoogleSignIn(
    scopes: ['email', 'profile'],
    // Add this if you continue to have issues - get the web client ID from Firebase Console
    // serverClientId: 'your-web-client-id.apps.googleusercontent.com',
  );
  final FirebaseAuth _firebaseAuth = FirebaseAuth.instance;
  final AuthApiService _authApiService = AuthApiService();

  /// Sign in with Google and authenticate with backend
  Future<Map<String, dynamic>?> signInWithGoogle() async {
    try {
      // Clear any previous sign-in state to avoid cached issues
      try {
        await _googleSignIn.signOut();
      } catch (e) {
        developer.log('Sign out error (ignoring): $e');
      }
      
      // Trigger the authentication flow
      final GoogleSignInAccount? googleUser = await _googleSignIn.signIn();
      
      if (googleUser == null) {
        // User cancelled the sign-in
        developer.log('Google Sign-In cancelled by user');
        return null;
      }

      developer.log('Google user obtained: ${googleUser.email}');

      // Obtain the auth details from the request
      final GoogleSignInAuthentication googleAuth = await googleUser.authentication;
      
      if (googleAuth.accessToken == null || googleAuth.idToken == null) {
        throw Exception('Failed to get Google authentication tokens');
      }

      developer.log('Google auth tokens obtained');

      // Try Firebase authentication, but fall back to Google-only if it fails
      UserCredential? userCredential;
      String? idToken;
      String email = '';
      String? name;
      String? photoUrl;

      try {
        // Create a new credential
        final credential = GoogleAuthProvider.credential(
          accessToken: googleAuth.accessToken,
          idToken: googleAuth.idToken,
        );

        // Sign in to Firebase with the Google credential
        userCredential = await _firebaseAuth.signInWithCredential(credential);
        developer.log('Firebase sign-in successful: ${userCredential.user?.email}');

        // Get user info from Firebase
        email = userCredential.user?.email ?? '';
        name = userCredential.user?.displayName;
        photoUrl = userCredential.user?.photoURL;

        // Try to get Firebase ID token
        try {
          idToken = await userCredential.user?.getIdToken();
          developer.log('Firebase ID token obtained successfully');
        } catch (e) {
          developer.log('Error getting Firebase ID token: $e');
          idToken = googleAuth.idToken; // Use Google ID token as fallback
        }
      } catch (e) {
        developer.log('Firebase authentication failed, using Google-only approach: $e');
        
        // Fall back to using Google user info directly
        email = googleUser.email;
        name = googleUser.displayName;
        photoUrl = googleUser.photoUrl;
        idToken = googleAuth.idToken; // Use Google ID token directly
      }
      
      if (idToken == null || email.isEmpty) {
        throw Exception('Failed to get authentication token or email');
      }

      // Send the ID token to your backend for verification using AuthApiService
      developer.log('Sending to backend - Email: $email, Name: $name');
      
      final responseData = await _authApiService.authenticateWithGoogle(
        idToken: idToken,
        email: email,
        name: name,
        photoUrl: photoUrl,
      );

      developer.log('Backend authentication successful: $responseData');
      return responseData;
    } on FirebaseAuthException catch (e) {
      developer.log('Firebase Auth error: ${e.code} - ${e.message}');
      throw Exception('Firebase authentication failed: ${e.message}');
    } on Exception catch (e) {
      developer.log('Google Sign-In error: $e');
      rethrow;
    } catch (e) {
      developer.log('Unexpected Google Sign-In error: $e');
      throw Exception('Google Sign-In failed: $e');
    }
  }

  /// Sign out from Google and Firebase
  Future<void> signOut() async {
    try {
      await _googleSignIn.signOut();
      await _firebaseAuth.signOut();
    } catch (e) {
      developer.log('Google Sign-Out error: $e');
      rethrow;
    }
  }

  /// Check if user is currently signed in with Google
  bool get isSignedIn => _firebaseAuth.currentUser != null;

  /// Get current user info
  User? get currentUser => _firebaseAuth.currentUser;
}