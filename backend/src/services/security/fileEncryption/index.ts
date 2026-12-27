export { 
  FileEncryptionService as FileEncryptionServiceClass, 
  EncryptedFile, 
  FileEncryptionOptions, 
  FileDecryptionResult 
} from './fileEncryptionService';

export { 
  EncryptedFileStorageService as EncryptedFileStorageServiceClass, 
  StoredEncryptedFile, 
  FileStorageOptions 
} from './encryptedFileStorage';

export { 
  SecureFileRetrievalService as SecureFileRetrievalServiceClass, 
  FileAccessOptions, 
  FileAccessContext 
} from './secureFileRetrieval';

// Re-export default instances for convenience
export { default as FileEncryptionService } from './fileEncryptionService';
export { default as EncryptedFileStorageService } from './encryptedFileStorage';
export { default as SecureFileRetrievalService } from './secureFileRetrieval';