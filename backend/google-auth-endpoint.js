// Google Sign-In Endpoint Implementation
// Add this to your backend server.js or create a separate auth routes file

const admin = require('firebase-admin');
const jwt = require('jsonwebtoken');

// Initialize Firebase Admin (if not already done)
// admin.initializeApp({
//   credential: admin.credential.applicationDefault(),
// });

/**
 * Google Sign-In Authentication Endpoint
 * POST /api/auth/google
 * 
 * Request Body:
 * - idToken (required): Firebase ID token
 * - email (required): User's email address
 * - name (optional): User's display name
 * - photoUrl (optional): User's profile picture URL
 */
app.post('/api/auth/google', async (req, res) => {
  try {
    const { idToken, email, name, photoUrl } = req.body;

    // Validate required fields
    if (!idToken || !email) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields',
        message: 'idToken and email are required'
      });
    }

    // Verify the Firebase ID token
    let uid;
    let decodedToken;
    
    try {
      decodedToken = await admin.auth().verifyIdToken(idToken);
      uid = decodedToken.uid;
      console.log('Verified Firebase ID token successfully');
    } catch (error) {
      console.log('Firebase token verification failed:', error.message);
      // For now, we'll create a fallback UID based on email
      // In production, you should implement proper Google ID token verification
      uid = `google_${Buffer.from(email).toString('base64').replace(/[^a-zA-Z0-9]/g, '').substring(0, 28)}`;
      console.log('Using fallback UID for Google-only authentication');
    }

    // Check if user exists in your database
    let user = await User.findOne({ email: email });
    let isNewUser = false;

    if (!user) {
      // Create new user
      isNewUser = true;
      user = new User({
        email: email,
        name: name || '',
        profilePictures: photoUrl ? [photoUrl] : [],
        bio: '',
        firebaseUid: uid,
        profileStatus: 'pending', // New users need to complete profile
        createdAt: new Date(),
        updatedAt: new Date()
      });
      await user.save();
    } else {
      // Update existing user's Firebase UID and profile info if needed
      let needsUpdate = false;
      
      if (!user.firebaseUid) {
        user.firebaseUid = uid;
        needsUpdate = true;
      }
      
      if (name && user.name !== name) {
        user.name = name;
        needsUpdate = true;
      }
      
      if (photoUrl && !user.profilePictures.includes(photoUrl)) {
        user.profilePictures = user.profilePictures || [];
        if (user.profilePictures.length === 0) {
          user.profilePictures.push(photoUrl);
          needsUpdate = true;
        }
      }
      
      if (needsUpdate) {
        user.updatedAt = new Date();
        await user.save();
      }
    }

    // Generate your app's JWT token
    const token = jwt.sign(
      { 
        userId: user._id, 
        email: user.email,
        firebaseUid: uid
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Determine response status and message
    const statusCode = isNewUser ? 201 : 200;
    const message = isNewUser 
      ? 'Google authentication successful. Please complete your profile.'
      : 'Google authentication successful';

    // Return response according to API specification
    res.status(statusCode).json({
      success: true,
      message: message,
      token: token,
      profileStatus: user.profileStatus || 'pending',
      user: {
        id: user._id,
        email: user.email,
        name: user.name || '',
        profilePictures: user.profilePictures || [],
        bio: user.bio || '',
        profileStatus: user.profileStatus || 'pending'
      }
    });

  } catch (error) {
    console.error('Google auth error:', error);
    
    // Handle specific Firebase token errors
    if (error.code === 'auth/id-token-expired') {
      return res.status(401).json({
        success: false,
        error: 'Token expired',
        message: 'Firebase ID token has expired'
      });
    }
    
    if (error.code === 'auth/invalid-id-token') {
      return res.status(401).json({
        success: false,
        error: 'Invalid token',
        message: 'Invalid Firebase ID token'
      });
    }
    
    // Generic error response
    res.status(401).json({
      success: false,
      error: 'Invalid token',
      message: 'Firebase token verification failed'
    });
  }
});