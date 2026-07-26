/**
 * Certificate helpers.
 *
 * Requirements: 7.1
 */

/**
 * Generate a unique verification hash for a certificate. Combines randomness with a
 * timestamp so repeated calls produce distinct, non-empty hashes.
 */
export function generateVerificationHash(): string {
  return (
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15) +
    Date.now().toString(36)
  );
}
