import bcrypt from 'bcrypt';

/**
 * Password Hashing Service
 * Uses bcrypt for secure password hashing with configurable salt rounds
 */

export class PasswordHashingService {
  // Default salt rounds (10+ recommended for production, 10 for development)
  private static readonly SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10);

  /**
   * Hash a password securely using bcrypt
   * @param password - The plaintext password to hash
   * @returns The bcrypt hash (includes salt)
   * @throws Error if hashing fails
   */
  static async hashPassword(password: string): Promise<string> {
    try {
      if (!password || typeof password !== 'string' || password.length === 0) {
        throw new Error('Password must be a non-empty string');
      }

      // Salt rounds: higher = slower = more secure
      // 10 rounds takes ~10 ms
      // 12 rounds takes ~100 ms
      // 15 rounds takes ~1 second
      const hash = await bcrypt.hash(password, this.SALT_ROUNDS);

      console.log(`[PasswordHashingService] Password hashed with ${this.SALT_ROUNDS} salt rounds`);
      return hash;
    } catch (error) {
      console.error('[PasswordHashingService] Error hashing password:', error);
      throw new Error(`Password hashing failed: ${(error as any).message}`);
    }
  }

  /**
   * Compare a plaintext password with a bcrypt hash
   * @param password - The plaintext password to check
   * @param hash - The bcrypt hash to compare against
   * @returns True if password matches the hash, false otherwise
   * @throws Error if comparison fails
   */
  static async comparePassword(password: string, hash: string): Promise<boolean> {
    try {
      if (!password || typeof password !== 'string') {
        throw new Error('Password must be a non-empty string');
      }

      if (!hash || typeof hash !== 'string') {
        throw new Error('Hash must be a non-empty string');
      }

      const isMatch = await bcrypt.compare(password, hash);

      return isMatch;
    } catch (error) {
      console.error('[PasswordHashingService] Error comparing passwords:', error);
      throw new Error(`Password comparison failed: ${(error as any).message}`);
    }
  }

  /**
   * Check if a string is a valid bcrypt hash
   * @param hash - The string to check
   * @returns True if it appears to be a bcrypt hash
   */
  static isValidBcryptHash(hash: string): boolean {
    if (!hash || typeof hash !== 'string') {
      return false;
    }

    // Bcrypt hashes start with $2a$, $2b$, $2x$, or $2y$
    // Followed by 2 digits (cost), then $ and 53 more characters
    const bcryptRegex = /^\$2[aby]\$\d{2}\$.{53}$/;
    return bcryptRegex.test(hash);
  }

  /**
   * Get current salt rounds configuration
   */
  static getSaltRounds(): number {
    return this.SALT_ROUNDS;
  }

  /**
   * Validate password strength
   * @param password - Password to validate
   * @returns Object with validation result and details
   */
  static validatePasswordStrength(password: string): {
    valid: boolean;
    strength: 'weak' | 'medium' | 'strong';
    suggestions: string[];
  } {
    const suggestions: string[] = [];
    let strength: 'weak' | 'medium' | 'strong' = 'weak';

    if (!password || password.length === 0) {
      return {
        valid: false,
        strength: 'weak',
        suggestions: ['Password is required']
      };
    }

    // Check length
    if (password.length < 8) {
      suggestions.push('Password should be at least 8 characters');
    }

    // Check for uppercase
    const hasUpperCase = /[A-Z]/.test(password);
    if (!hasUpperCase) {
      suggestions.push('Add uppercase letters (A-Z)');
    }

    // Check for lowercase
    const hasLowerCase = /[a-z]/.test(password);
    if (!hasLowerCase) {
      suggestions.push('Add lowercase letters (a-z)');
    }

    // Check for numbers
    const hasNumbers = /\d/.test(password);
    if (!hasNumbers) {
      suggestions.push('Add numbers (0-9)');
    }

    // Check for special characters
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
    if (!hasSpecialChar) {
      suggestions.push('Add special characters (!@#$%^&*, etc.)');
    }

    // Determine strength
    let checksPassed = 0;
    if (hasUpperCase) checksPassed++;
    if (hasLowerCase) checksPassed++;
    if (hasNumbers) checksPassed++;
    if (hasSpecialChar) checksPassed++;

    if (password.length >= 12 && checksPassed >= 3) {
      strength = 'strong';
    } else if (checksPassed >= 2) {
      strength = 'medium';
    }

    // Determine validity (minimum requirements)
    const valid = password.length >= 8 && hasUpperCase && hasLowerCase && hasNumbers;

    return {
      valid,
      strength,
      suggestions: suggestions.length > 0 ? suggestions : []
    };
  }

  /**
   * Generate a temporary password for testing
   * Only for development/testing purposes
   */
  static generateTemporaryPassword(): string {
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const special = '!@#$%^&*()';

    let password = '';
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += special[Math.floor(Math.random() * special.length)];

    // Add random characters to reach 12 characters
    const all = uppercase + lowercase + numbers + special;
    for (let i = password.length; i < 12; i++) {
      password += all[Math.floor(Math.random() * all.length)];
    }

    // Shuffle password
    return password.split('').sort(() => Math.random() - 0.5).join('');
  }
}

export default PasswordHashingService;
