/**
 * Firebase Cloud Functions for Mythos
 * 
 * This module defines Cloud Functions to be deployed to Firebase.
 * Key function: Auto-delete messages older than the retention window (default 10 days).
 * 
 * Deployment:
 * 1. Install Firebase CLI: npm install -g firebase-tools
 * 2. Initialize Firebase: firebase init functions
 * 3. Deploy: firebase deploy --only functions
 */

/**
 * Cloud Function: Scheduled Message Purger
 * 
 * Runs every 24 hours to delete messages that have exceeded their retention window.
 * Triggered by Cloud Scheduler cron job.
 * 
 * Cron Schedule: "0 2 * * *" (2 AM UTC daily)
 * 
 * Environment Variables:
 * - RETENTION_DAYS: Default retention window (default: 10)
 * - BATCH_SIZE: Number of documents to delete per batch (default: 500)
 * 
 * Firestore Structure:
 * messages/
 *   {conversationId}/
 *     {messageId}:
 *       - expiresAt: timestamp
 *       - createdAt: timestamp
 *       - senderNickname: string
 *       - recipientNickname: string
 *       - ciphertext: string (encrypted)
 *       - encryption: { algorithm, iv, salt, tag }
 *       - read: boolean
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

/**
 * Initialize Firebase Admin SDK
 */
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

/**
 * Configuration
 */
const RETENTION_DAYS = parseInt(process.env.RETENTION_DAYS || "10", 10);
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE || "500", 10);
const MAX_BATCHES = 10; // Safety limit to prevent runaway deletions

/**
 * Cloud Function: Scheduled Message Purger
 * 
 * Deletes messages that have exceeded their retention window.
 * Runs daily at 2 AM UTC.
 */
export const purgeExpiredMessages = functions.pubsub
  .schedule("0 2 * * *") // 2 AM UTC daily
  .timeZone("UTC")
  .onRun(async (context: any) => {
    console.log(`[${new Date().toISOString()}] Starting message purge job`);
    console.log(`Retention window: ${RETENTION_DAYS} days`);

    try {
      const now = new Date();
      const cutoffDate = new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000);

      console.log(`Deleting messages older than: ${cutoffDate.toISOString()}`);

      let totalDeleted = 0;
      let batchCount = 0;

      // Get all conversations
      const conversationsSnapshot = await db.collectionGroup("messages").limit(1).get();
      const conversationIds = new Set<string>();

      // Iterate through all messages to find conversations
      const allMessagesQuery = db.collectionGroup("messages");
      const allMessagesSnapshot = await allMessagesQuery.get();

      allMessagesSnapshot.forEach((doc: any) => {
        const conversationId = doc.ref.parent.parent?.id;
        if (conversationId) {
          conversationIds.add(conversationId);
        }
      });

      console.log(`Found ${conversationIds.size} conversations`);

      // Process each conversation
      for (const conversationId of conversationIds) {
        if (batchCount >= MAX_BATCHES) {
          console.warn(`Reached maximum batch limit (${MAX_BATCHES}). Stopping purge.`);
          break;
        }

        const messagesRef = db.collection("messages").doc(conversationId).collection("messages");
        const expiredQuery = messagesRef.where("expiresAt", "<", cutoffDate);

        const expiredSnapshot = await expiredQuery.limit(BATCH_SIZE).get();

        if (expiredSnapshot.empty) {
          console.log(`No expired messages in conversation: ${conversationId}`);
          continue;
        }

        console.log(`Deleting ${expiredSnapshot.size} messages from conversation: ${conversationId}`);

        // Batch delete
        const batch = db.batch();
        expiredSnapshot.forEach((doc: any) => {
          batch.delete(doc.ref);
        });

        await batch.commit();
        totalDeleted += expiredSnapshot.size;
        batchCount++;

        // Log deletion details
        expiredSnapshot.forEach((doc: any) => {
          const data = doc.data();
          console.log(
            `[DELETED] Message ${doc.id} from ${data.senderNickname} to ${data.recipientNickname} (created: ${data.createdAt.toDate().toISOString()})`
          );
        });
      }

      console.log(
        `[${new Date().toISOString()}] Message purge completed. Total deleted: ${totalDeleted}`
      );

      // Log purge event
      await logPurgeEvent({
        timestamp: now,
        messagesDeleted: totalDeleted,
        conversationsProcessed: Math.min(conversationIds.size, batchCount),
        cutoffDate,
      });

      return { success: true, messagesDeleted: totalDeleted };
    } catch (error) {
      console.error("Error during message purge:", error);
      await logPurgeEvent({
        timestamp: new Date(),
        messagesDeleted: 0,
        conversationsProcessed: 0,
        error: String(error),
      });
      throw error;
    }
  });

/**
 * Cloud Function: Cleanup Orphaned Conversations
 * 
 * Removes conversation documents that have no messages.
 * Runs daily at 3 AM UTC.
 */
export const cleanupOrphanedConversations = functions.pubsub
  .schedule("0 3 * * *") // 3 AM UTC daily
  .timeZone("UTC")
  .onRun(async (context: any) => {
    console.log(`[${new Date().toISOString()}] Starting orphaned conversation cleanup`);

    try {
      const conversationsRef = db.collection("messages");
      const conversationsSnapshot = await conversationsRef.get();

      let totalDeleted = 0;

      for (const conversationDoc of conversationsSnapshot.docs) {
        const messagesRef = conversationDoc.ref.collection("messages");
        const messagesSnapshot = await messagesRef.limit(1).get();

        if (messagesSnapshot.empty) {
          console.log(`Deleting orphaned conversation: ${conversationDoc.id}`);
          await conversationDoc.ref.delete();
          totalDeleted++;
        }
      }

      console.log(
        `[${new Date().toISOString()}] Orphaned conversation cleanup completed. Total deleted: ${totalDeleted}`
      );

      return { success: true, conversationsDeleted: totalDeleted };
    } catch (error) {
      console.error("Error during orphaned conversation cleanup:", error);
      throw error;
    }
  });

/**
 * Cloud Function: Monitor Message Quota
 * 
 * Tracks storage usage and alerts if approaching quota limits.
 * Runs every 6 hours.
 */
export const monitorStorageQuota = functions.pubsub
  .schedule("0 */6 * * *") // Every 6 hours
  .timeZone("UTC")
  .onRun(async (context: any) => {
    console.log(`[${new Date().toISOString()}] Checking storage quota`);

    try {
      const messagesRef = db.collectionGroup("messages");
      const snapshot = await messagesRef.get();

      const totalMessages = snapshot.size;
      const estimatedStorageGB = (totalMessages * 2) / 1024; // Rough estimate: 2KB per message

      console.log(`Total messages: ${totalMessages}`);
      console.log(`Estimated storage: ${estimatedStorageGB.toFixed(2)} GB`);

      if (estimatedStorageGB > 10) {
        console.warn(`Storage quota warning: ${estimatedStorageGB.toFixed(2)} GB used`);
      }

      return { success: true, totalMessages, estimatedStorageGB };
    } catch (error) {
      console.error("Error monitoring storage quota:", error);
      throw error;
    }
  });

/**
 * Log purge event for audit trail
 */
async function logPurgeEvent(event: any): Promise<void> {
  try {
    await db.collection("_audit").collection("purge_events").add({
      ...event,
      timestamp: admin.firestore.Timestamp.now(),
    });
  } catch (error) {
    console.error("Error logging purge event:", error);
  }
}
