/**
 * Stripe API Client
 * 
 * Server-side client for creating and managing PaymentIntents.
 * Handles all communication with Stripe's REST API.
 * 
 * Environment Variables Required:
 * - STRIPE_SECRET_KEY: Secret key for server-side operations
 * - STRIPE_PUBLISHABLE_KEY: Public key for client-side operations
 */

import {
  CreatePaymentIntentRequest,
  PaymentIntentResponse,
  PaymentIntentStatus,
  ConfirmPaymentIntentRequest,
  UpdatePaymentIntentStatusRequest,
} from "./payment-intent";

/**
 * Stripe API Configuration
 */
const STRIPE_API_BASE = "https://api.stripe.com/v1";
const STRIPE_API_VERSION = "2024-04-10";

/**
 * Get Stripe Secret Key from environment
 */
function getStripeSecretKey(): string {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY environment variable is not set");
  }
  return key;
}

/**
 * Create Basic Auth header for Stripe API
 */
function createAuthHeader(): string {
  const secretKey = getStripeSecretKey();
  const encoded = Buffer.from(`${secretKey}:`).toString("base64");
  return `Basic ${encoded}`;
}

/**
 * Create common Stripe API headers
 */
function createHeaders(): Record<string, string> {
  return {
    Authorization: createAuthHeader(),
    "Content-Type": "application/x-www-form-urlencoded",
    "Stripe-Version": STRIPE_API_VERSION,
    "User-Agent": "Mythos-PaymentEngine/1.0",
  };
}

/**
 * Convert object to URL-encoded form data
 */
function toFormData(obj: Record<string, any>): string {
  const params = new URLSearchParams();
  
  const flattenObject = (prefix: string, data: any) => {
    Object.entries(data).forEach(([key, value]) => {
      const fullKey = prefix ? `${prefix}[${key}]` : key;
      
      if (value === null || value === undefined) {
        return;
      }
      
      if (typeof value === "object" && !Array.isArray(value)) {
        flattenObject(fullKey, value);
      } else if (Array.isArray(value)) {
        value.forEach((item, index) => {
          params.append(`${fullKey}[${index}]`, String(item));
        });
      } else {
        params.append(fullKey, String(value));
      }
    });
  };
  
  flattenObject("", obj);
  return params.toString();
}

/**
 * Make a request to the Stripe API
 */
async function makeStripeRequest<T>(
  method: "GET" | "POST" | "DELETE",
  endpoint: string,
  data?: Record<string, any>
): Promise<T> {
  const url = `${STRIPE_API_BASE}${endpoint}`;
  const options: RequestInit = {
    method,
    headers: createHeaders(),
  };

  if (data && (method === "POST" || method === "DELETE")) {
    options.body = toFormData(data);
  }

  const response = await fetch(url, options);

  if (!response.ok) {
    const errorData = await response.json();
    throw new StripeError(
      errorData.error?.message || `Stripe API error: ${response.status}`,
      response.status,
      errorData.error?.code
    );
  }

  return response.json() as Promise<T>;
}

/**
 * Custom error class for Stripe API errors
 */
export class StripeError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public stripeCode?: string
  ) {
    super(message);
    this.name = "StripeError";
  }
}

/**
 * Create a new PaymentIntent
 * 
 * This creates a PaymentIntent in "pending" state. It will remain pending
 * until the messaging handshake between users is confirmed, at which point
 * it transitions to "messaging_confirmed" and can be processed.
 */
export async function createPaymentIntent(
  request: CreatePaymentIntentRequest
): Promise<PaymentIntentResponse> {
  const stripeRequestData = {
    amount: request.amount,
    currency: request.currency,
    description: request.description,
    statement_descriptor: request.statementDescriptor,
    metadata: {
      senderNickname: request.metadata.senderNickname,
      recipientNickname: request.metadata.recipientNickname,
      conversationId: request.metadata.conversationId,
      messageId: request.metadata.messageId,
      description: request.metadata.description,
      status: PaymentIntentStatus.PENDING,
      createdAt: new Date().toISOString(),
    },
    // Do NOT confirm immediately - keep in pending state
    confirm: false,
  };

  const response = await makeStripeRequest<any>(
    "POST",
    "/payment_intents",
    stripeRequestData
  );

  return mapStripePaymentIntentToResponse(response);
}

/**
 * Retrieve a PaymentIntent by ID
 */
export async function getPaymentIntent(paymentIntentId: string): Promise<PaymentIntentResponse> {
  const response = await makeStripeRequest<any>(
    "GET",
    `/payment_intents/${paymentIntentId}`
  );

  return mapStripePaymentIntentToResponse(response);
}

/**
 * Confirm a PaymentIntent after messaging handshake
 * 
 * This transitions the PaymentIntent from "pending" to "messaging_confirmed"
 * and then processes the payment.
 */
export async function confirmPaymentIntent(
  request: ConfirmPaymentIntentRequest
): Promise<PaymentIntentResponse> {
  const stripeRequestData: Record<string, any> = {
    confirm: true,
  };

  if (request.paymentMethodId) {
    stripeRequestData.payment_method = request.paymentMethodId;
  }

  if (request.returnUrl) {
    stripeRequestData.return_url = request.returnUrl;
  }

  const response = await makeStripeRequest<any>(
    "POST",
    `/payment_intents/${request.paymentIntentId}/confirm`,
    stripeRequestData
  );

  return mapStripePaymentIntentToResponse(response);
}

/**
 * Cancel a PaymentIntent
 */
export async function cancelPaymentIntent(paymentIntentId: string): Promise<PaymentIntentResponse> {
  const response = await makeStripeRequest<any>(
    "POST",
    `/payment_intents/${paymentIntentId}/cancel`
  );

  return mapStripePaymentIntentToResponse(response);
}

/**
 * Update PaymentIntent metadata (used to track status changes)
 */
export async function updatePaymentIntentMetadata(
  paymentIntentId: string,
  metadata: Record<string, string>
): Promise<PaymentIntentResponse> {
  const response = await makeStripeRequest<any>(
    "POST",
    `/payment_intents/${paymentIntentId}`,
    { metadata }
  );

  return mapStripePaymentIntentToResponse(response);
}

/**
 * Map Stripe's PaymentIntent response to our internal format
 */
function mapStripePaymentIntentToResponse(stripeIntent: any): PaymentIntentResponse {
  const statusMap: Record<string, PaymentIntentStatus> = {
    requires_payment_method: PaymentIntentStatus.PENDING,
    requires_confirmation: PaymentIntentStatus.PENDING,
    requires_action: PaymentIntentStatus.REQUIRES_ACTION,
    processing: PaymentIntentStatus.PROCESSING,
    succeeded: PaymentIntentStatus.SUCCEEDED,
    requires_capture: PaymentIntentStatus.PROCESSING,
    canceled: PaymentIntentStatus.CANCELED,
  };

  const status = statusMap[stripeIntent.status] || PaymentIntentStatus.PENDING;

  return {
    id: stripeIntent.id,
    status,
    amount: stripeIntent.amount,
    currency: stripeIntent.currency,
    clientSecret: stripeIntent.client_secret,
    metadata: stripeIntent.metadata || {},
    createdAt: stripeIntent.created,
    expiresAt: stripeIntent.expires_at,
    lastError: stripeIntent.last_payment_error ? {
      code: stripeIntent.last_payment_error.code,
      message: stripeIntent.last_payment_error.message,
    } : undefined,
  };
}

/**
 * List PaymentIntents for a conversation
 * (Useful for transaction history)
 */
export async function listPaymentIntents(
  conversationId: string,
  limit: number = 10
): Promise<PaymentIntentResponse[]> {
  const response = await makeStripeRequest<any>(
    "GET",
    `/payment_intents?limit=${limit}&expand[]=data.charges&metadata[conversationId]=${conversationId}`
  );

  return response.data.map(mapStripePaymentIntentToResponse);
}

/**
 * Retrieve Stripe publishable key for client-side operations
 * This should be called from the server and sent to the client
 */
export function getStripePublishableKey(): string {
  const key = process.env.STRIPE_PUBLISHABLE_KEY;
  if (!key) {
    throw new Error("STRIPE_PUBLISHABLE_KEY environment variable is not set");
  }
  return key;
}
