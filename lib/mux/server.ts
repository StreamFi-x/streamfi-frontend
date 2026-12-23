import { randomUUID } from "crypto";
import Mux from "@mux/mux-node";
import { getMuxBreaker } from "@/lib/resilience/breakers";
import { logger } from "@/lib/tracing/logger";
import { mintPlaybackToken } from "@/lib/mux/playback-token";

// Check if Mux credentials are configured
if (!process.env.MUX_TOKEN_ID || !process.env.MUX_TOKEN_SECRET) {
  const errorMsg = "Mux credentials not configured!";
  logger.error(errorMsg, {
    muxTokenIdPresent: !!process.env.MUX_TOKEN_ID,
    muxTokenSecretPresent: !!process.env.MUX_TOKEN_SECRET,
  });
}

// Every call goes through the Mux circuit breaker (#1418): bounded by its
// timeout, cancelled through its abort signal, and failing fast while Mux is
// unavailable. The SDK's own retries are off: they would multiply the wait
// inside one call, and a retried create could make a second live stream.
const mux = new Mux({
  tokenId: process.env.MUX_TOKEN_ID!,
  tokenSecret: process.env.MUX_TOKEN_SECRET!,
  maxRetries: 0,
});

interface MuxRequestOptions {
  signal: AbortSignal;
  timeout: number;
  maxRetries: 0;
}

function muxCall<T>(
  fn: (options: MuxRequestOptions) => Promise<T>,
  timeoutMs?: number
): Promise<T> {
  const breaker = getMuxBreaker();
  const timeout = timeoutMs ?? breaker.config.timeoutMs;
  return breaker.execute(signal => fn({ signal, timeout, maxRetries: 0 }), {
    timeoutMs: timeout,
  });
}

export interface MuxStreamData {
  id: string;
  streamKey: string;
  playbackId: string;
  signedPlaybackId?: string;
  status: string;
  rtmpUrl: string;
  isActive?: boolean;
}

/**
 * Every live stream this app creates carries `passthrough` starting with this
 * prefix. A create call that times out (and is aborted) may still have been
 * processed by Mux, in which case the caller never learns the stream id; the
 * tag is how the orphan sweep (lib/mux/orphan-sweep.ts) finds such streams
 * later and tells them apart from streams created by anyone else.
 */
export const MUX_CREATE_PASSTHROUGH_PREFIX = "streamfi:create:";

export async function createMuxStream(streamData?: {
  name: string;
  record?: boolean;
  latencyMode?: "low" | "standard";
  withSignedPlayback?: boolean;
}) {
  const startTime = Date.now();

  try {
    logger.info("Creating Mux stream", {
      operation: "createMuxStream",
      record: streamData?.record,
      latencyMode: streamData?.latencyMode,
    });

    const record = streamData?.record === true;
    const latencyMode = streamData?.latencyMode ?? "low";
    const policies = streamData?.withSignedPlayback
      ? (["public", "signed"] as const)
      : (["public"] as const);

    const liveStream = await muxCall(options =>
      mux.video.liveStreams.create(
        {
          playback_policy: policies as any,
          ...(record && {
            new_asset_settings: {
              playback_policy: policies as any,
            },
          }),
          passthrough: `${MUX_CREATE_PASSTHROUGH_PREFIX}${randomUUID()}`,
          reconnect_window: 60,
          latency_mode: latencyMode,
          max_continuous_duration: 43200,
        },
        options
      )
    );

    // Get the playback IDs from the created stream
    const publicPlayback = liveStream.playback_ids?.find(
      p => p.policy === "public"
    );
    const signedPlayback = liveStream.playback_ids?.find(
      p => p.policy === "signed"
    );
    const playbackId =
      publicPlayback?.id || liveStream.playback_ids?.[0]?.id || "";
    const signedPlaybackId = signedPlayback?.id;

    const durationMs = Date.now() - startTime;
    logger.info("Mux stream created successfully", {
      operation: "createMuxStream",
      streamId: liveStream.id,
      durationMs,
    });

    return {
      id: liveStream.id,
      streamKey: liveStream.stream_key || "",
      playbackId,
      signedPlaybackId,
      status: liveStream.status || "idle",
      rtmpUrl: "rtmp://global-live.mux.com:5222/app",
      isActive: liveStream.status === "active",
    };
  } catch (error: any) {
    const durationMs = Date.now() - startTime;
    logger.error("Mux stream creation failed", {
      operation: "createMuxStream",
      durationMs,
      errorMessage: error?.message,
      muxStatus: error?.response?.status,
    });
    throw new Error(`Failed to create Mux stream: ${error?.message || error}`);
  }
}

export async function getMuxStream(streamId: string) {
  const startTime = Date.now();

  try {
    logger.debug("Retrieving Mux stream", {
      operation: "getMuxStream",
      streamId,
    });

    const liveStream = await muxCall(options =>
      mux.video.liveStreams.retrieve(streamId, options)
    );

    const durationMs = Date.now() - startTime;
    logger.debug("Mux stream retrieved", {
      operation: "getMuxStream",
      streamId,
      durationMs,
    });

    const publicPlayback = liveStream.playback_ids?.find(
      p => p.policy === "public"
    );
    const signedPlayback = liveStream.playback_ids?.find(
      p => p.policy === "signed"
    );
    const playbackId =
      publicPlayback?.id || liveStream.playback_ids?.[0]?.id || "";
    const signedPlaybackId = signedPlayback?.id;

    return {
      id: liveStream.id,
      streamKey: liveStream.stream_key || "",
      playbackId,
      signedPlaybackId,
      status: liveStream.status || "idle",
      rtmpUrl: "rtmp://global-live.mux.com:5222/app",
      isActive: liveStream.status === "active",
    };
  } catch (error) {
    const durationMs = Date.now() - startTime;
    logger.error("Mux stream retrieval failed", {
      operation: "getMuxStream",
      streamId,
      durationMs,
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    throw new Error("Failed to retrieve Mux stream");
  }
}

export async function deleteMuxStream(streamId: string) {
  const startTime = Date.now();

  try {
    logger.info("Deleting Mux stream", {
      operation: "deleteMuxStream",
      streamId,
    });

    await muxCall(options => mux.video.liveStreams.delete(streamId, options));

    const durationMs = Date.now() - startTime;
    logger.info("Mux stream deleted", {
      operation: "deleteMuxStream",
      streamId,
      durationMs,
    });

    return true;
  } catch (error) {
    const durationMs = Date.now() - startTime;
    logger.error("Mux stream deletion failed", {
      operation: "deleteMuxStream",
      streamId,
      durationMs,
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    throw new Error("Failed to delete Mux stream");
  }
}

export async function getMuxStreamMetrics(streamId: string) {
  const startTime = Date.now();

  try {
    logger.debug("Fetching Mux stream metrics", {
      operation: "getMuxStreamMetrics",
      streamId,
    });

    const liveStream = await muxCall(options =>
      mux.video.liveStreams.retrieve(streamId, options)
    );

    const durationMs = Date.now() - startTime;
    logger.debug("Mux stream metrics fetched", {
      operation: "getMuxStreamMetrics",
      streamId,
      durationMs,
    });

    return {
      streamId: liveStream.id,
      status: liveStream.status || "idle",
      isActive: liveStream.status === "active",
      createdAt: liveStream.created_at,
      reconnectWindow: liveStream.reconnect_window,
      latencyMode: liveStream.latency_mode,
    };
  } catch (error) {
    const durationMs = Date.now() - startTime;
    logger.error("Mux metrics fetch failed", {
      operation: "getMuxStreamMetrics",
      streamId,
      durationMs,
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    throw new Error("Failed to get stream metrics");
  }
}

export async function getPlaybackUrl(playbackId: string) {
  try {
    // Mux HLS playback URL format
    return `https://stream.mux.com/${playbackId}.m3u8`;
  } catch (error) {
    logger.error("Mux playback URL error", error, {
      operation: "getPlaybackUrl",
      playbackId,
    });
    throw new Error("Failed to get playback URL");
  }
}

/**
 * Update the recording preference on an existing Mux live stream.
 *
 * Mux allows updating `new_asset_settings` via the live-stream update API.
 * Enabling sets a public-playback asset policy so the stream is saved when it
 * ends; disabling clears it so no new asset is created. Note: changes take
 * effect for the *next* broadcast segment — Mux cannot retroactively stop
 * recording a segment already in progress, so the UI should inform creators
 * accordingly (#755).
 */
export async function updateMuxStreamRecording(
  streamId: string,
  enable: boolean
): Promise<{ success: boolean; streamId: string }> {
  const startTime = Date.now();
  try {
    logger.info("Updating Mux stream recording setting", {
      operation: "updateMuxStreamRecording",
      streamId,
      enable,
    });

    await muxCall(options =>
      mux.video.liveStreams.update(
        streamId,
        {
          new_asset_settings: (enable
            ? { playback_policy: ["public"] }
            : {}) as unknown as Parameters<
            typeof mux.video.liveStreams.update
          >[1]["new_asset_settings"],
        },
        options
      )
    );

    const durationMs = Date.now() - startTime;
    logger.info("Mux stream recording updated", {
      operation: "updateMuxStreamRecording",
      streamId,
      enable,
      durationMs,
    });

    return { success: true, streamId };
  } catch (error) {
    const durationMs = Date.now() - startTime;
    logger.error("Mux recording update failed", {
      operation: "updateMuxStreamRecording",
      streamId,
      enable,
      durationMs,
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    throw new Error(
      `Failed to update Mux recording setting: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

export async function enableMuxStreamRecording(streamId: string) {
  try {
    // Mux automatically creates assets when new_asset_settings is configured
    // during stream creation, so recording is handled automatically
    const liveStream = await muxCall(options =>
      mux.video.liveStreams.retrieve(streamId, options)
    );
    return {
      recordingEnabled: !!liveStream.new_asset_settings,
      streamId: liveStream.id,
    };
  } catch (error) {
    logger.error("Mux recording check error", error, {
      operation: "enableMuxStreamRecording",
      streamId,
    });
    throw new Error("Failed to check recording status");
  }
}

export async function createMuxSignedUrl(
  playbackId: string,
  type: "video" | "thumbnail" = "video",
  options?: { expirationSeconds?: number }
): Promise<string> {
  try {
    const audience = type === "thumbnail" ? "t" : "v";
    const token = mintPlaybackToken(playbackId, {
      audience,
      ttlSeconds: options?.expirationSeconds,
    });

    if (!token) {
      throw new Error(
        "Mux signing keys (MUX_SIGNING_KEY_ID, MUX_SIGNING_KEY_PRIVATE) are not configured or invalid."
      );
    }

    const baseUrl =
      type === "thumbnail"
        ? `https://image.mux.com/${playbackId}/thumbnail.jpg`
        : `https://stream.mux.com/${playbackId}.m3u8`;

    return `${baseUrl}?token=${token}`;
  } catch (error) {
    logger.error("Mux signed URL error", error, {
      operation: "createMuxSignedUrl",
      playbackId,
      type,
    });
    throw error instanceof Error
      ? error
      : new Error("Failed to create signed URL");
  }
}

export async function getMuxAsset(assetId: string) {
  try {
    const asset = await muxCall(
      options => mux.video.assets.retrieve(assetId, options),
      MUX_RECONCILE_TIMEOUT_MS
    );
    return {
      id: asset.id,
      status: asset.status,
      duration: asset.duration,
      playbackIds: asset.playback_ids,
      createdAt: asset.created_at,
      errors: asset.errors,
      isErrored: asset.status === "errored",
    };
  } catch (error) {
    logger.error("Mux asset retrieval error", error, {
      operation: "getMuxAsset",
      assetId,
    });
    throw new Error("Failed to retrieve Mux asset");
  }
}

export async function disableMuxStream(streamId: string) {
  try {
    await muxCall(options => mux.video.liveStreams.disable(streamId, options));
    return { success: true, streamId };
  } catch (error) {
    logger.error("Mux stream disable error", error, {
      operation: "disableMuxStream",
      streamId,
    });
    throw new Error("Failed to disable Mux stream");
  }
}

export async function enableMuxStream(streamId: string) {
  try {
    await muxCall(options => mux.video.liveStreams.enable(streamId, options));
    return { success: true, streamId };
  } catch (error) {
    logger.error("Mux stream enable error", error, {
      operation: "enableMuxStream",
      streamId,
    });
    throw new Error("Failed to enable Mux stream");
  }
}

// Helper to check Mux stream health
export async function getMuxStreamHealth(streamId: string) {
  try {
    const liveStream = await muxCall(options =>
      mux.video.liveStreams.retrieve(streamId, options)
    );

    return {
      streamId: liveStream.id,
      isActive: liveStream.status === "active",
      status: liveStream.status,
      reconnectWindow: liveStream.reconnect_window,
      latencyMode: liveStream.latency_mode,
      // recent_asset_ids contains Mux asset UUIDs, not timestamps (#759).
      // Exposed as recentAssetId so callers are not tempted to pass it to
      // `new Date()`. Use createdAt for time-based recency.
      recentAssetId: liveStream.recent_asset_ids?.[0] ?? null,
      createdAt: liveStream.created_at ?? null,
    };
  } catch (error) {
    logger.error("Mux stream health error", error, {
      operation: "getMuxStreamHealth",
      streamId,
    });
    throw new Error("Failed to get stream health");
  }
}

export type MuxLiveState =
  | { state: "active" | "idle" | "disabled" }
  | { state: "not_found" }
  | { state: "unknown"; httpStatus?: number; error: string };

/**
 * Ground truth for "is this stream live right now" used by reconciliation.
 * Unlike the helpers above it keeps the failure mode: 404 means the stream no
 * longer exists, while rate limits, 5xx and network errors mean the state is
 * unknown and callers must not act on it.
 */
export async function getMuxLiveStreamState(
  streamId: string
): Promise<MuxLiveState> {
  try {
    const liveStream = await muxCall(options =>
      mux.video.liveStreams.retrieve(streamId, options)
    );
    const status = liveStream.status;
    if (status === "active" || status === "idle" || status === "disabled") {
      return { state: status };
    }
    return { state: "unknown", error: `unexpected status "${status}"` };
  } catch (error) {
    const httpStatus =
      typeof (error as { status?: unknown })?.status === "number"
        ? (error as { status: number }).status
        : undefined;
    if (httpStatus === 404) {
      return { state: "not_found" };
    }
    return {
      state: "unknown",
      httpStatus,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// ── Live-state reconciliation (#1399) ────────────────────────────────────────
// Unlike the helpers above these throw instead of swallowing errors: the
// reconciliation job must be able to tell "Mux says idle" apart from "we
// could not reach Mux", and never treats a failure as an observation.

export type MuxLiveStreamStatus = "active" | "idle" | "disabled" | "not_found";

const MUX_LIST_PAGE_SIZE = 100;
const MUX_LIST_MAX_PAGES = 50;

export interface ActiveMuxLiveStreams {
  ids: Set<string>;
  /** false when the page cap was hit before Mux ran out of results. */
  complete: boolean;
  pages: number;
}

/** Every live stream Mux currently reports as `active` (paginated). */
export async function listActiveMuxLiveStreamIds(): Promise<ActiveMuxLiveStreams> {
  const ids = new Set<string>();
  for (let page = 1; page <= MUX_LIST_MAX_PAGES; page++) {
    const result = await muxCall(options =>
      mux.video.liveStreams.list(
        { status: "active", limit: MUX_LIST_PAGE_SIZE, page },
        options
      )
    );
    const items: unknown = result?.data;
    if (!Array.isArray(items)) {
      throw new Error("Unexpected Mux live stream list response shape");
    }
    for (const item of items as Array<{ id?: unknown; status?: unknown }>) {
      if (typeof item?.id !== "string" || typeof item.status !== "string") {
        throw new Error("Unexpected Mux live stream entry shape");
      }
      if (item.status === "active") {
        ids.add(item.id);
      }
    }
    if (items.length < MUX_LIST_PAGE_SIZE) {
      return { ids, complete: true, pages: page };
    }
  }
  return { ids, complete: false, pages: MUX_LIST_MAX_PAGES };
}

export interface MuxLiveStreamSummary {
  id: string;
  status: string;
  createdAt: Date;
  passthrough: string | null;
}

/** One page of live streams in any status (Mux returns newest first). */
export async function listMuxLiveStreamsPage(
  page: number,
  limit: number
): Promise<MuxLiveStreamSummary[]> {
  const result = await muxCall(
    options => mux.video.liveStreams.list({ page, limit }, options),
    MUX_RECONCILE_TIMEOUT_MS
  );
  const items: unknown = result?.data;
  if (!Array.isArray(items)) {
    throw new Error("Unexpected Mux live stream list response shape");
  }
  return (
    items as Array<{
      id: string;
      status: string;
      created_at: string;
      passthrough?: string;
    }>
  ).map(item => ({
    id: item.id,
    status: item.status,
    createdAt: new Date(Number(item.created_at) * 1000),
    passthrough: item.passthrough ?? null,
  }));
}

/** Current status of a single live stream, straight from Mux. */
export async function getMuxLiveStreamStatus(
  streamId: string
): Promise<MuxLiveStreamStatus> {
  try {
    const liveStream = await muxCall(options =>
      mux.video.liveStreams.retrieve(streamId, options)
    );
    return liveStream.status;
  } catch (error) {
    if (error instanceof Mux.NotFoundError) {
      return "not_found";
    }
    throw error;
  }
}

// ── Result-typed helpers for reconciliation and account purge ────────────────
// Unlike the helpers above, these do not wrap errors: callers must be able to
// tell "the resource does not exist" (a result) apart from a timeout, rate
// limit or outage (an error). The SDK already retries 429/5xx/timeouts with
// backoff (maxRetries = 2).

export interface MuxAssetSummary {
  id: string;
  status: string;
  createdAt: Date;
  liveStreamId: string | null;
  isLive: boolean;
  playbackId: string | null;
}

const MUX_RECONCILE_TIMEOUT_MS = 20_000;

export function isMuxNotFound(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { status?: unknown }).status === 404
  );
}

function toAssetSummary(asset: {
  id: string;
  status: string;
  created_at: string;
  live_stream_id?: string;
  is_live?: boolean;
  playback_ids?: Array<{ id: string }>;
}): MuxAssetSummary {
  return {
    id: asset.id,
    status: asset.status,
    createdAt: new Date(Number(asset.created_at) * 1000),
    liveStreamId: asset.live_stream_id ?? null,
    isLive: asset.is_live ?? false,
    playbackId: asset.playback_ids?.[0]?.id ?? null,
  };
}

/** One page of assets (Mux returns newest first). */
export async function listMuxAssetsPage(
  page: number,
  limit: number
): Promise<MuxAssetSummary[]> {
  const result = await muxCall(
    options => mux.video.assets.list({ page, limit }, options),
    MUX_RECONCILE_TIMEOUT_MS
  );
  return result.data.map(toAssetSummary);
}

/** The asset, or null when Mux answers 404. Any other failure throws. */
export async function retrieveMuxAsset(
  assetId: string
): Promise<MuxAssetSummary | null> {
  try {
    const asset = await muxCall(options =>
      mux.video.assets.retrieve(assetId, options)
    );
    return toAssetSummary(asset);
  } catch (err) {
    if (isMuxNotFound(err)) {
      return null;
    }
    throw err;
  }
}

/** Idempotent: an already-deleted asset is reported as "not_found". */
export async function deleteMuxAssetIfExists(
  assetId: string
): Promise<"deleted" | "not_found"> {
  try {
    await muxCall(
      options => mux.video.assets.delete(assetId, options),
      MUX_RECONCILE_TIMEOUT_MS
    );
    return "deleted";
  } catch (err) {
    if (isMuxNotFound(err)) {
      return "not_found";
    }
    throw err;
  }
}

/** Idempotent: an already-deleted live stream is reported as "not_found". */
export async function deleteMuxLiveStreamIfExists(
  streamId: string
): Promise<"deleted" | "not_found"> {
  try {
    await muxCall(
      options => mux.video.liveStreams.delete(streamId, options),
      MUX_RECONCILE_TIMEOUT_MS
    );
    return "deleted";
  } catch (err) {
    if (isMuxNotFound(err)) {
      return "not_found";
    }
    throw err;
  }
}
