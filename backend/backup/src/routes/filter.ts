import { Router } from 'express';
import { 
    createOrUpdateFilter, 
    getUserFilter, 
    deleteUserFilter,
    getFilteredUsers,
    getFilterOptions,
    getAllUserFilters,
    createDefaultFiltersForAllModes,
    getFilterByMode,
    updateFilterByMode,
    deleteFilterByMode
} from '../controllers/filterController';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';
import { profileEncryptionMiddleware } from '../middleware/security/profileEncryptionMiddleware';

const router = Router();

// Apply encryption middleware to all routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // No routes to skip for filters
  requireEncryption: false // Allow gradual rollout
}));

// Apply profile-specific encryption for filter preferences
router.use(profileEncryptionMiddleware({
  enabled: true,
  encryptRequestProfiles: true,
  encryptResponseProfiles: true,
  skipRoutes: ['/options'], // Skip filter options endpoint
  profileFields: ['profile', 'user', 'preferences', 'filters'],
  logSanitized: true
}));

// Add encryption headers
router.use(addEncryptionHeaders());

// All filter routes require authentication
router.use(authMiddleware);

// EXISTING ROUTES (now mode-aware via query parameter)
// Create or update user filter preferences (?mode=swipeSizzle)
router.post('/', createOrUpdateFilter);

// Get current user's filter preferences (?mode=swipeSizzle)
router.get('/', getUserFilter);

// Delete user filter (reset to defaults) (?mode=swipeSizzle)
router.delete('/', deleteUserFilter);

// Get filtered users based on current user's preferences (?mode=swipeSizzle)
router.get('/users', getFilteredUsers);

// Get all filter options for frontend dropdowns
router.get('/options', getFilterOptions);

// NEW MODE-SPECIFIC ROUTES
// Get all user filters across all modes
router.get('/all-modes', getAllUserFilters);

// Create default filters for all enabled modes
router.post('/create-defaults', createDefaultFiltersForAllModes);

// Mode-specific routes (alternative to query parameters)
router.get('/mode/:mode', getFilterByMode);
router.put('/mode/:mode', updateFilterByMode);
router.delete('/mode/:mode', deleteFilterByMode);

export default router;