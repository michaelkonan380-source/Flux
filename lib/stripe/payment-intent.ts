/**
 * Stripe PaymentIntent Handshake Module
 * 
 * Handles creation, validation, and status tracking of PaymentIntent objects.
 * PaymentIntents are held in a pending state until the messaging handshake
 * between users is confirmed, reducing risk of orphaned transactions.
 */

import { z } from "zod";

/**
 * PaymentIntent Status Enum
 * - pending: Created but not yet confirmed by both parties
 * - messaging_confirmed: Messaging handshake complete, ready for processing
 * - processing: Stripe is processing the payment
 * - succeeded: Payment completed successfully
 * - requires_action: User action needed (e.g., 3D Secure)
 * - failed: Payment failed
 * - canceled: Payment was canceled
 */
export enum PaymentIntentStatus {
  PENDING = "pending",
  MESSAGING_CONFIRMED = "messaging_confirmed",
  PROCESSING = "processing",
  SUCCEEDED = "succeeded",
  REQUIRES_ACTION = "requires_action",
  FAILED = "failed",
  CANCELED = "canceled",
}

/**
 * PaymentIntent Metadata Schema
 * Stores additional context about the payment
 */
export const PaymentIntentMetadataSchema = z.object({
  senderNickname: z.string().describe("Sender's anonymous nickname"),
  recipientNickname: z.string().describe("Recipient's anonymous nickname"),
  conversationId: z.string().describe("Unique conversation identifier"),
  messageId: z.string().optional().describe("Associated message ID if payment is tied to a message"),
  description: z.string().optional().describe("Human-readable payment description"),
});

export type PaymentIntentMetadata = z.infer<typeof PaymentIntentMetadataSchema>;

/**
 * PaymentIntent Request Schema
 * Used when initiating a new payment
 */
export const CreatePaymentIntentRequestSchema = z.object({
  amount: z.number().int().positive().describe("Amount in cents (e.g., 1000 = $10.00)"),
  currency: z.string().length(3).default("usd").describe("ISO 4217 currency code"),
  metadata: PaymentIntentMetadataSchema,
  description: z.string().optional(),
  statementDescriptor: z.string().max(22).optional().describe("Appears on customer's bank statement"),
});

export type CreatePaymentIntentRequest = z.infer<typeof CreatePaymentIntentRequestSchema>;

/**
 * PaymentIntent Response Schema
 * Returned from Stripe API
 */
export const PaymentIntentResponseSchema = z.object({
  id: z.string().describe("Stripe PaymentIntent ID (pi_...)"),
  status: z.nativeEnum(PaymentIntentStatus),
  amount: z.number().int(),
  currency: z.string(),
  clientSecret: z.string().describe("Client secret for frontend payment confirmation"),
  metadata: PaymentIntentMetadataSchema,
  createdAt: z.number().describe("Unix timestamp"),
  expiresAt: z.number().optional().describe("Unix timestamp when intent expires"),
  lastError: z.object({
    code: z.string(),
    message: z.string(),
  }).optional(),
});

export type PaymentIntentResponse = z.infer<typeof PaymentIntentResponseSchema>;

/**
 * PaymentIntent Confirmation Request
 * Used when confirming a payment after messaging handshake
 */
export const ConfirmPaymentIntentRequestSchema = z.object({
  paymentIntentId: z.string().describe("Stripe PaymentIntent ID"),
  paymentMethodId: z.string().optional().describe("Stripe PaymentMethod ID for card"),
  returnUrl: z.string().url().optional().describe("Return URL for 3D Secure redirects"),
});

export type ConfirmPaymentIntentRequest = z.infer<typeof ConfirmPaymentIntentRequestSchema>;

/**
 * PaymentIntent Status Update Request
 * Used to update the status after messaging confirmation
 */
export const UpdatePaymentIntentStatusRequestSchema = z.object({
  paymentIntentId: z.string(),
  status: z.nativeEnum(PaymentIntentStatus),
  reason: z.string().optional().describe("Reason for status change"),
});

export type UpdatePaymentIntentStatusRequest = z.infer<typeof UpdatePaymentIntentStatusRequestSchema>;

/**
 * Validates a PaymentIntent response from Stripe
 */
export function validatePaymentIntentResponse(data: unknown): PaymentIntentResponse {
  return PaymentIntentResponseSchema.parse(data);
}

/**
 * Validates a create request
 */
export function validateCreatePaymentIntentRequest(data: unknown): CreatePaymentIntentRequest {
  return CreatePaymentIntentRequestSchema.parse(data);
}

/**
 * Checks if a payment is ready for processing (messaging confirmed)
 */
export function isPaymentReadyForProcessing(status: PaymentIntentStatus): boolean {
  return status === PaymentIntentStatus.MESSAGING_CONFIRMED;
}

/**
 * Checks if a payment is in a terminal state
 */
export function isPaymentTerminal(status: PaymentIntentStatus): boolean {
  return [
    PaymentIntentStatus.SUCCEEDED,
    PaymentIntentStatus.FAILED,
    PaymentIntentStatus.CANCELED,
  ].includes(status);
}

/**
 * Checks if a payment requires user action
 */
export function requiresUserAction(status: PaymentIntentStatus): boolean {
  return status === PaymentIntentStatus.REQUIRES_ACTION;
}

/**
 * Formats amount for display (cents to dollars)
 */
export function formatAmount(amountInCents: number, currency: string = "USD"): string {
  const dollars = amountInCents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(dollars);
}

/**
 * Generates a unique conversation ID from two nicknames
 * Ensures consistent ID regardless of order
 */
export function generateConversationId(nickname1: string, nickname2: string): string {
  const sorted = [nickname1, nickname2].sort();
  return `conv_${sorted[0]}_${sorted[1]}_${Date.now()}`;
}

/**
 * Extracts metadata from a PaymentIntent
 */
export function extractMetadata(paymentIntent: PaymentIntentResponse): PaymentIntentMetadata {
  return PaymentIntentMetadataSchema.parse(paymentIntent.metadata);
}
