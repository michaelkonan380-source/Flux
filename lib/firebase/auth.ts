/**
 * Firebase Authentication Module
 * 
 * Handles anonymous authentication with random nickname generation.
 * Each user is assigned a unique, random nickname for privacy.
 * PIN-based access control is implemented at the Firestore level.
 */

import { z } from "zod";

/**
 * Anonymous User Schema
 * Represents a user authenticated with a random nickname
 */
export const AnonymousUserSchema = z.object({
  uid: z.string().describe("Firebase UID"),
  nickname: z.string().describe("Random nickname assigned to user"),
  createdAt: z.date().describe("Timestamp when user was created"),
  lastActive: z.date().describe("Last activity timestamp"),
  pin: z.string().optional().describe("Optional PIN for ledger access (hashed)"),
});

export type AnonymousUser = z.infer<typeof AnonymousUserSchema>;

/**
 * Nickname generation configuration
 */
const ADJECTIVES = [
  "Silent", "Swift", "Bright", "Calm", "Clever", "Daring", "Eager", "Fierce",
  "Golden", "Happy", "Icy", "Jolly", "Kind", "Lively", "Mighty", "Noble",
  "Quiet", "Rapid", "Smart", "Trusty", "Unique", "Vivid", "Witty", "Zealous",
];

const ANIMALS = [
  "Ant", "Bear", "Cat", "Dog", "Eagle", "Fox", "Goat", "Hawk",
  "Ibis", "Jaguar", "Kite", "Lion", "Moose", "Newt", "Owl", "Panda",
  "Quail", "Raven", "Swan", "Tiger", "Urchin", "Viper", "Wolf", "Xenops",
];

/**
 * Generate a random nickname
 * Format: Adjective + Animal + 4-digit number
 * Example: "SilentFox_2847"
 */
export function generateRandomNickname(): string {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  const number = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, "0");

  return `${adjective}${animal}_${number}`;
}

/**
 * Validate nickname format
 */
export function isValidNickname(nickname: string): boolean {
  return /^[A-Z][a-z]+[A-Z][a-z]+_\d{4}$/.test(nickname);
}

/**
 * Firebase Authentication Request Schema
 */
export const FirebaseAuthRequestSchema = z.object({
  nickname: z.string().optional().describe("Custom nickname (if not provided, one is generated)"),
  pin: z.string().optional().describe("Optional PIN for ledger access"),
});

export type FirebaseAuthRequest = z.infer<typeof FirebaseAuthRequestSchema>;

/**
 * Firebase Authentication Response Schema
 */
export const FirebaseAuthResponseSchema = z.object({
  uid: z.string().describe("Firebase UID"),
  nickname: z.string().describe("Assigned nickname"),
  token: z.string().describe("Firebase ID token"),
  createdAt: z.date().describe("User creation timestamp"),
});

export type FirebaseAuthResponse = z.infer<typeof FirebaseAuthResponseSchema>;

/**
 * PIN validation schema
 * PINs should be numeric, 4-6 digits
 */
export const PinSchema = z.string().regex(/^\d{4,6}$/, "PIN must be 4-6 digits");

/**
 * Validates a PIN
 */
export function validatePin(pin: string): boolean {
  try {
    PinSchema.parse(pin);
    return true;
  } catch {
    return false;
  }
}

/**
 * Hash a PIN using a simple algorithm
 * In production, use bcrypt or similar
 */
export function hashPin(pin: string): string {
  // This is a placeholder - in production, use bcrypt
  // For now, we'll use a simple hash for demonstration
  const encoder = new TextEncoder();
  const data = encoder.encode(pin);
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    hash = ((hash << 5) - hash) + data[i];
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(16);
}

/**
 * Verify a PIN against a hash
 */
export function verifyPin(pin: string, hash: string): boolean {
  return hashPin(pin) === hash;
}

/**
 * Create an anonymous user with a random nickname
 * This is a client-side function that prepares data for Firebase
 */
export function createAnonymousUser(request?: FirebaseAuthRequest): Omit<AnonymousUser, "uid"> {
  const nickname = request?.nickname || generateRandomNickname();
  
  if (!isValidNickname(nickname)) {
    throw new Error(`Invalid nickname format: ${nickname}`);
  }

  const now = new Date();
  
  return {
    nickname,
    createdAt: now,
    lastActive: now,
    pin: request?.pin ? hashPin(request.pin) : undefined,
  };
}

/**
 * Validate Firebase auth response
 */
export function validateFirebaseAuthResponse(data: unknown): FirebaseAuthResponse {
  return FirebaseAuthResponseSchema.parse(data);
}

/**
 * Extract user info from Firebase token payload
 */
export function extractUserFromToken(tokenPayload: any): Partial<AnonymousUser> {
  return {
    uid: tokenPayload.uid,
    nickname: tokenPayload.custom_claims?.nickname,
  };
}
