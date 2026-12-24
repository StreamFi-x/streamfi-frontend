/**
 * In-memory gift batch registry. Batches are created by the gifting flow; this route only reads
 * them. Persistence is out of scope for this route, so the store is process-local.
 */
export type GiftBatchStatus = "pending" | "processing" | "completed" | "failed";

export interface GiftBatch {
  batchId: string;
  senderId: string;
  status: GiftBatchStatus;
  total: number;
  sent: number;
  failed: number;
}

const batches = new Map<string, GiftBatch>();

export function putGiftBatch(batch: GiftBatch): void {
  batches.set(batch.batchId, { ...batch });
}

export function getGiftBatch(batchId: string): GiftBatch | undefined {
  const batch = batches.get(batchId);
  return batch ? { ...batch } : undefined;
}

export function clearGiftBatches(): void {
  batches.clear();
}
