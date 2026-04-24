/**
 * Firebase Security Rules Documentation for Mythos
 * 
 * These rules enforce strict access control to ensure:
 * 1. Only authenticated users can access their own data
 * 2. PIN-based access to ledger and payment history
 * 3. Message access restricted to conversation participants
 * 4. No cross-user data leakage
 * 5. Rate limiting to prevent abuse
 * 
 * The actual rules are defined in firestore.rules file
 */

/**
 * Security Rules Configuration
 * 
 * Key Principles:
 * 
 * 1. Authentication Required
 *    - All operations require Firebase authentication
 *    - Anonymous auth with custom claims for nickname
 * 
 * 2. Ownership Verification
 *    - Users can only access their own data
 *    - Verified through UID and nickname matching
 * 
 * 3. PIN-Based Access Control
 *    - Sensitive operations (payments, ledger) require PIN verification
 *    - PIN is hashed before transmission
 * 
 * 4. Rate Limiting
 *    - Prevents abuse by limiting operations per time window
 *    - Message creation: 100 per minute per conversation
 *    - Payment creation: 5 per hour per user
 *    - Conversation creation: 10 per hour per user
 * 
 * 5. Message Expiration
 *    - Messages must have valid expiresAt timestamp
 *    - Cloud Function handles actual deletion
 * 
 * 6. Immutability
 *    - Core fields cannot be modified after creation
 *    - Prevents tampering with transaction history
 * 
 * 7. Conversation Isolation
 *    - Only participants can access conversation data
 *    - Prevents cross-user data leakage
 */

export const securityRulesInfo = {
  deployment: {
    step1: "Copy the rules from firestore.rules file",
    step2: "Run: firebase deploy --only firestore:rules",
    step3: "Verify in Firebase Console"
  },
  collections: {
    users: "User profiles with PIN hash",
    conversations: "Conversation metadata",
    messages: "Encrypted messages (subcollection)",
    payments: "Payment records",
    ledger: "Transaction history",
    audit: "Audit trail (admin only)"
  },
  accessControl: {
    authentication: "All operations require authentication",
    pinVerification: "Sensitive operations require PIN",
    rateLimiting: "Prevents abuse with operation limits",
    participantVerification: "Only conversation participants can access",
    autoExpiration: "Messages expire automatically"
  }
};
