// DDoS protection service exports
export { default as DDoSProtectionService } from './ddosProtectionService';
export { default as IPManagementService } from './ipManagementService';

// Re-export types and interfaces
export type {
  DDoSConfig,
  DDoSDetectionResult,
  IPReputation,
  EmergencyMode
} from './ddosProtectionService';

export type {
  IPBlockRequest,
  IPWhitelistRequest,
  IPAnalytics,
  BulkIPOperation
} from './ipManagementService';