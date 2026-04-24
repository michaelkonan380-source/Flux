/**
 * Firebase Firestore Messaging Module
 * 
 * Handles encrypted message storage and retrieval.
 * Messages are stored with encryption metadata and automatic deletion timestamps.
 */

import { z } from "zod";

/**
 * Message Encryption Schema
 * Stores encryption metadata for client-side decryption
 */
export const MessageEncryptionSchema = z.object({
  algorithm: z.enum(["AES-256-GCM", "ChaCha20-Poly1305"]).default("AES-256-GCM"),
  iv: z.string().describe("Base64-encoded initialization vector"),
  salt: z.string().describe("Base64-encoded salt for key derivation"),
  tag: z.string().describe("Base64-encoded authentication tag"),
});

export type MessageEncryption = z.infer<typeof MessageEncryptionSchema>;

/**
 * Encrypted Message Schema
 * Represents a message stored in Firestore
 */
export const EncryptedMessageSchema = z.object({
  id: z.string().describe("Unique message ID"),
  conversationId: z.string().describe("Conversation identifier"),
  senderNickname: z.string().describe("Sender's anonymous nickname"),
  recipientNickname: z.string().describe("Recipient's anonymous nickname"),
  ciphertext: z.string().describe("Base64-encoded encrypted message content"),
  encryption: MessageEncryptionSchema,
  createdAt: z.date().describe("Message creation timestamp"),
  expiresAt: z.date().describe("Automatic deletion timestamp (default: 10 days)"),
  read: z.boolean().default(false).describe("Whether recipient has read the message"),
  readAt: z.date().optional().describe("Timestamp when message was read"),
  paymentIntentId: z.string().optional().describe("Associated payment ID if applicable"),
});

export type EncryptedMessage = z.infer<typeof EncryptedMessageSchema>;

/**
 * Message Thread Schema
 * Represents a conversation between two users
 */
export const MessageThreadSchema = z.object({
  id: z.string().describe("Conversation ID"),
  participant1Nickname: z.string(),
  participant2Nickname: z.string(),
  createdAt: z.date(),
  lastMessageAt: z.date(),
  messageCount: z.number().int().nonnegative(),
  lastMessagePreview: z.string().optional().describe("Preview of last message (encrypted)"),
});

export type MessageThread = z.infer<typeof MessageThreadSchema>;

/**
 * Create message request schema
 */
export const CreateMessageRequestSchema = z.object({
  conversationId: z.string(),
  senderNickname: z.string(),
  recipientNickname: z.string(),
  ciphertext: z.string().describe("Base64-encoded encrypted content"),
  encryption: MessageEncryptionSchema,
  paymentIntentId: z.string().optional(),
  retentionDays: z.number().int().min(1).max(90).default(10),
});

export type CreateMessageRequest = z.infer<typeof CreateMessageRequestSchema>;

/**
 * Calculate expiration timestamp
 */
export function calculateExpirationTime(retentionDays: number = 10): Date {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + retentionDays);
  return expiresAt;
}

/**
 * Create a new encrypted message for storage
 */
export function createEncryptedMessage(
  request: CreateMessageRequest
): Omit<EncryptedMessage, "id"> {
  const now = new Date();
  
  return {
    conversationId: request.conversationId,
    senderNickname: request.senderNickname,
    recipientNickname: request.recipientNickname,
    ciphertext: request.ciphertext,
    encryption: request.encryption,
    createdAt: now,
    expiresAt: calculateExpirationTime(request.retentionDays),
    read: false,
    paymentIntentId: request.paymentIntentId,
  };
}

/**
 * Message query filters
 */
export const MessageQuerySchema = z.object({
  conversationId: z.string(),
  limit: z.number().int().min(1).max(100).default(50),
  startAfter: z.date().optional().describe("Pagination cursor"),
  unreadOnly: z.boolean().default(false),
});

export type MessageQuery = z.infer<typeof MessageQuerySchema>;

/**
 * Message batch operation schema
 */
export const MessageBatchOperationSchema = z.object({
  messageIds: z.array(z.string()).min(1),
  operation: z.enum(["mark_read", "delete", "expire"]),
});

export type MessageBatchOperation = z.infer<typeof MessageBatchOperationSchema>;

/**
 * Validate an encrypted message
 */
export function validateEncryptedMessage(data: unknown): EncryptedMessage {
  return EncryptedMessageSchema.parse(data);
}

/**
 * Check if a message has expired
 */
export function isMessageExpired(message: EncryptedMessage): boolean {
  return new Date() > message.expiresAt;
}

/**
 * Get time until message expires (in seconds)
 */
export function getTimeUntilExpiration(message: EncryptedMessage): number {
  const now = new Date();
  const expiresAt = new Date(message.expiresAt);
  return Math.max(0, (expiresAt.getTime() - now.getTime()) / 1000);
}

/**
 * Format expiration time for display
 */
export function formatExpirationTime(message: EncryptedMessage): string {
  const seconds = getTimeUntilExpiration(message);
  
  if (seconds === 0) return "Expired";
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  
  return `${Math.floor(seconds / 86400)}d`;
}

/**
 * Create a message thread from two nicknames
 */
export function createMessageThread(
  nickname1: string,
  nickname2: string
): Omit<MessageThread, "id"> {
  const now = new Date();
  
  return {
    participant1Nickname: nickname1,
    participant2Nickname: nickname2,
    createdAt: now,
    lastMessageAt: now,
    messageCount: 0,
  };
}

/**
 * Validate message query
 */
export function validateMessageQuery(data: unknown): MessageQuery {
  return MessageQuerySchema.parse(data);
}

/**
 * Validate batch operation
 */
export function validateBatchOperation(data: unknown): MessageBatchOperation {
  return MessageBatchOperationSchema.parse(data);
}
