import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK (singleton pattern)
let firebaseInitialized = false;

export const initializeFirebase = () => {
  if (firebaseInitialized || admin.apps.length > 0) {
    return admin;
  }

  try {
    // Check if running in test environment
    if (process.env.NODE_ENV === 'test') {
      console.log('Running in test environment - skipping Firebase initialization');
      firebaseInitialized = true;
      return admin;
    }

    const firebaseConfig = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    };

    // Validate Firebase configuration
    if (!firebaseConfig.projectId || !firebaseConfig.clientEmail || !firebaseConfig.privateKey) {
      console.error('Firebase configuration missing:', {
        projectId: !!firebaseConfig.projectId,
        clientEmail: !!firebaseConfig.clientEmail,
        privateKey: !!firebaseConfig.privateKey
      });
      throw new Error('Firebase Admin SDK configuration is incomplete');
    }

    admin.initializeApp({
      credential: admin.credential.cert(firebaseConfig),
      projectId: firebaseConfig.projectId,
    });

    firebaseInitialized = true;
    console.log('Firebase Admin SDK initialized successfully for notifications');
  } catch (error) {
    console.error('Failed to initialize Firebase Admin SDK:', error);
    throw error;
  }

  return admin;
};

// Export initialized admin instance
export default admin;
