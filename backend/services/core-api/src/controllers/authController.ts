import { Request, Response } from "express";
import User from "../models/User";
import jwt from "jsonwebtoken";
import { getAuth, initializeFirebase } from "../config/firebase";
import { generateOTP, sendOtpEmail, sendOtpSMS, verifyOTP } from "../services/auth/otp";
import { gamificationInitService } from "../services/gamification/core/gamificationInitService";
import { SecureAuthFlow } from "../utils/secureAuthFlow";
import { EncryptedRequest } from "../middleware/security/apiEncryptionMiddleware";
import { PasswordHashingService } from "../services/security/passwordHashing";

// Register a new user with secure authentication flow
export const register = async (req: EncryptedRequest, res: Response) => {
  try {
    // Extract secure credentials from encrypted request
    const credentials = SecureAuthFlow.extractSecureCredentials(req);
    SecureAuthFlow.validateCredentials(credentials, ['name', 'email', 'password']);

    const { name, email, password } = credentials as { name: string; email: string; password: string };

    // Log registration attempt
    SecureAuthFlow.logAuthAttempt(req, 'register', false, undefined, 'attempt');

    // Hash password before saving
    const hashedPassword = await PasswordHashingService.hashPassword(password);

    const newUser = new User({ name, email, password: hashedPassword });
    await newUser.save();

    // Log successful registration
    SecureAuthFlow.logAuthAttempt(req, 'register', true, newUser._id.toString());

    const response = SecureAuthFlow.createSecureResponse(true, {
      message: "User registered successfully",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email
      }
    });

    res.status(201).json(response);
  } catch (error) {
    SecureAuthFlow.handleAuthError(req, res, error as Error, 'register');
  }
};

// Verify OTP with secure authentication flow
export const verifyUserOTP = async (req: EncryptedRequest, res: Response) => {
  try {
    // Extract secure credentials from encrypted request
    const credentials = SecureAuthFlow.extractSecureCredentials(req);
    console.log("OTP verification request body:", SecureAuthFlow.sanitizeCredentials(credentials));
    
    const { email, phone, otp } = credentials;

    if ((!email && !phone) || !otp) {
      const response = SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_002',
        message: "Email or phone and OTP are required"
      });
      return res.status(400).json(response);
    }

    const identifier = email || phone;
    if (!identifier || !otp) {
      const response = SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_002',
        message: "Email or phone and OTP are required"
      });
      return res.status(400).json(response);
    }
    
    console.log("Verifying OTP for identifier:", identifier, "with OTP:", otp);
    const isValid = verifyOTP(identifier, otp);

    if (!isValid) {
      SecureAuthFlow.logAuthAttempt(req, 'otp', false, undefined, 'Invalid OTP');
      const response = SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_003',
        message: "Invalid OTP"
      });
      return res.status(400).json(response);
    }

    // Check if user exists in DB and get user data
    let user = null;
    if (email) {
      user = await User.findOne({ email });
    } else if (phone) {
      // Since User model doesn't have phone field, we'll handle phone-based auth differently
      // For now, return an error for phone-based auth
      const response = SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_004',
        message: "Phone-based authentication not supported yet. Please use email."
      });
      return res.status(400).json(response);
    }

    if (!user) {
      // Create a basic user record for OTP verification
      console.log("User not found, creating basic user for:", email);
      user = new User({
        email: email,
        name: email ? email.split("@")[0] : "User", // Use email prefix as default name
        dateOfBirth: new Date("1990-01-01"), // Default date, user must update later
        gender: "Prefer Not to Say", // Default gender
        bio: "",
        interests: [],
        profilePictures: [],
        profileStatus: "pending", // New user needs to complete profile
        location: {
          type: "Point",
          coordinates: [0, 0], // Default coordinates
        },
      });
      await user.save();
      console.log("Basic user created:", user._id);

      // Initialize gamification profile for new user
      try {
        await gamificationInitService.initializeUserGamification(user._id.toString());
        await gamificationInitService.awardWelcomeBonus(user._id.toString());
        console.log("Gamification profile initialized for new user:", user._id);
      } catch (gamificationError) {
        console.error("Failed to initialize gamification profile:", gamificationError);
        // Don't fail the registration if gamification fails
      }
    }

    // Generate JWT token with user ID
    const token = jwt.sign(
      {
        email: user.email,
        id: user._id,
      },
      process.env.JWT_SECRET as string,
      { expiresIn: "24h" }
    );

    // Track daily login for gamification (for existing users)
    // TODO: Re-enable when gamification services are fully implemented
    let loginReward = null;
    // if (user.profileStatus !== "pending") { // Only for existing users, not new registrations
    //   try {
    //     const { matchIntegrationService } = await import('../services/gamification/integration/matchIntegrationService');
    //     await matchIntegrationService.initialize();
    //     
    //     loginReward = await matchIntegrationService.handleDailyLogin(user._id.toString());
    //   } catch (gamificationError) {
    //     console.warn('Failed to track daily login for gamification:', gamificationError);
    //     // Don't fail the login if gamification fails
    //   }
    // }

    // Log successful OTP verification
    SecureAuthFlow.logAuthAttempt(req, 'otp', true, user._id.toString());

    // Determine status code based on profile completion
    const statusCode = user.profileStatus === "pending" ? 201 : 200;
    const message =
      user.profileStatus === "pending"
        ? "OTP verified successfully. Please complete your profile."
        : "OTP verified successfully";

    const response = SecureAuthFlow.createSecureResponse(true, {
      message,
      token,
      profileStatus: user.profileStatus,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        profileStatus: user.profileStatus,
        profilePictures: user.profilePictures,
        bio: user.bio,
      },
      loginReward: loginReward || undefined
    });

    // DEBUG: Print the complete response being sent to frontend
    console.log('=== OTP VERIFICATION RESPONSE ===');
    console.log('Status Code:', statusCode);
    console.log('Response Keys:', Object.keys(response));
    console.log('Token Present:', !!token);
    console.log('Token Length:', token ? token.length : 0);
    console.log('Full Response:', JSON.stringify(response, null, 2));
    console.log('=== END OTP VERIFICATION RESPONSE ===');

    res.status(statusCode).json(response);
  } catch (error) {
    SecureAuthFlow.handleAuthError(req, res, error as Error, 'otp');
  }
};

// GetIn method for login via email or phone with secure authentication flow
export const getIn = async (req: EncryptedRequest, res: Response) => {
  try {
    console.log("[GetIn] Request received");
    console.log("[GetIn] Request body:", JSON.stringify(req.body, null, 2));
    console.log("[GetIn] Encryption enabled:", req.encryptionEnabled);

    // Extract secure credentials from encrypted request
    const credentials = SecureAuthFlow.extractSecureCredentials(req);
    console.log("[GetIn] Extracted credentials:", SecureAuthFlow.sanitizeCredentials(credentials));
    const { email, phone } = credentials;
    
    if (!email && !phone) {
      console.log("[GetIn] Validation failed - no email or phone provided");
      const response = SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_005',
        message: "Email or phone number is required"
      });
      return res.status(400).json(response);
    }
    let otp;
    if (email) {
      otp = generateOTP(email); // generateOTP is not async
      console.log("Generated OTP for email:", email, "OTP:", otp);
      await sendOtpEmail(email, otp);
    } else if (phone) {
      otp = generateOTP(phone); // generateOTP is not async
      console.log("Generated OTP for phone:", phone, "OTP:", otp);
      await sendOtpSMS(phone, otp);
    }
    // Log successful OTP send
    SecureAuthFlow.logAuthAttempt(req, 'login', true, undefined, 'OTP sent');

    const response = SecureAuthFlow.createSecureResponse(true, {
      message: "OTP sent successfully"
    });
    res.status(200).json(response);
  } catch (error) {
    SecureAuthFlow.handleAuthError(req, res, error as Error, 'login');
  }
};

// Google Sign-In endpoint with secure authentication flow
export const googleAuth = async (req: EncryptedRequest, res: Response) => {
  try {
    // Extract secure credentials from encrypted request
    const credentials = SecureAuthFlow.extractSecureCredentials(req);
    const { idToken, email, name, photoUrl } = credentials;

    // Validate required fields
    if (!idToken || !email) {
      const response = SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_006',
        message: "idToken and email are required"
      });
      return res.status(400).json(response);
    }

    // Initialize Firebase if not already done
    initializeFirebase();

    // Verify the Firebase ID token
    let uid: string;
    let decodedToken;
    try {
      decodedToken = await getAuth().verifyIdToken(idToken);
      if (!decodedToken.email_verified || decodedToken.email?.toLowerCase() !== email.toLowerCase()) {
        return res.status(401).json(SecureAuthFlow.createSecureResponse(false, null, {
          code: 'AUTH_007',
          message: 'Firebase token does not verify the supplied email address'
        }));
      }
      uid = decodedToken.uid;
      console.log("Verified Firebase ID token successfully");
    } catch (error: any) {
      console.warn("Firebase token verification failed");
      return res.status(401).json(SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_008',
        message: 'Invalid or expired Firebase ID token'
      }));
    }

    // Check if user exists in your database
    let user = await User.findOne({ email: email });
    let isNewUser = false;

    if (!user) {
      // Create new user
      isNewUser = true;
      user = new User({
        email: email,
        name: name || (email ? email.split("@")[0] : "User"),
        dateOfBirth: new Date("1990-01-01"), // Default date, user must update later
        gender: "Prefer Not to Say", // Default gender
        bio: "",
        interests: [],
        profilePictures: photoUrl ? [photoUrl] : [],
        firebaseUid: uid,
        profileStatus: "pending", // New user needs to complete profile
        location: {
          type: "Point",
          coordinates: [0, 0], // Default coordinates
        },
      });
      await user.save();

      // Initialize gamification profile for new Google user
      try {
        await gamificationInitService.initializeUserGamification(user._id.toString());
        await gamificationInitService.awardWelcomeBonus(user._id.toString());
        console.log("Gamification profile initialized for new Google user:", user._id);
      } catch (gamificationError) {
        console.error("Failed to initialize gamification profile for Google user:", gamificationError);
        // Don't fail the registration if gamification fails
      }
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
        await user.save();
      }
    }

    // Generate your app's JWT token
    const token = jwt.sign(
      {
        userId: user._id,
        email: user.email,
        firebaseUid: uid,
        id: user._id,
      },
      process.env.JWT_SECRET as string,
      { expiresIn: "7d" }
    );

    // Track daily login for gamification (for existing users)
    // TODO: Re-enable when gamification services are fully implemented
    let loginReward = null;
    // if (!isNewUser && user.profileStatus !== "pending") {
    //   try {
    //     const { matchIntegrationService } = await import('../services/gamification/integration/matchIntegrationService');
    //     await matchIntegrationService.initialize();
    //     
    //     loginReward = await matchIntegrationService.handleDailyLogin(user._id.toString());
    //   } catch (gamificationError) {
    //     console.warn('Failed to track daily login for Google auth gamification:', gamificationError);
    //     // Don't fail the login if gamification fails
    //   }
    // }

    // Log successful Google authentication
    SecureAuthFlow.logAuthAttempt(req, 'google', true, user._id.toString());

    // Determine response status and message
    const statusCode = isNewUser ? 201 : 200;
    const message = isNewUser
      ? "Google authentication successful. Please complete your profile."
      : "Google authentication successful";

    const response = SecureAuthFlow.createSecureResponse(true, {
      message,
      token,
      profileStatus: user.profileStatus || "pending",
      user: {
        id: user._id,
        email: user.email,
        name: user.name || "",
        profilePictures: user.profilePictures || [],
        bio: user.bio || "",
        profileStatus: user.profileStatus || "pending",
      },
      loginReward: loginReward || undefined
    });

    res.status(statusCode).json(response);
  } catch (error: any) {
    console.error("Google auth error:", error);
    SecureAuthFlow.handleAuthError(req, res, error, 'google');
  }
};

// Refresh JWT token with secure authentication flow
export const refreshToken = async (req: EncryptedRequest, res: Response) => {
  try {
    // Extract secure credentials from encrypted request
    const credentials = SecureAuthFlow.extractSecureCredentials(req);
    const { email } = credentials;

    if (!email) {
      const response = SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_007',
        message: "Email is required"
      });
      return res.status(400).json(response);
    }

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      SecureAuthFlow.logAuthAttempt(req, 'refresh', false, undefined, 'User not found');
      const response = SecureAuthFlow.createSecureResponse(false, null, {
        code: 'AUTH_008',
        message: "User not found"
      });
      return res.status(401).json(response);
    }

    // Generate new token with longer expiration
    const token = jwt.sign(
      {
        email: user.email,
        id: user._id,
      },
      process.env.JWT_SECRET as string,
      { expiresIn: "7d" } // Extended to 7 days
    );

    // Log successful token refresh
    SecureAuthFlow.logAuthAttempt(req, 'refresh', true, user._id.toString());

    const response = SecureAuthFlow.createSecureResponse(true, {
      token,
      profileStatus: user.profileStatus,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        profileStatus: user.profileStatus,
        profilePictures: user.profilePictures,
        bio: user.bio,
        location: user.location,
      }
    });

    res.status(200).json(response);
  } catch (error) {
    SecureAuthFlow.handleAuthError(req, res, error as Error, 'refresh');
  }
};
