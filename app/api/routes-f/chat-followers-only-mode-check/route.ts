import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody, validateQuery } from "@/app/api/routes-f/_lib/validate";

export const chatFollowersOnlyMode = new Map<string, boolean>();
export const chatFollowers = new Map<string, Set<string>>();

const modeSchema = z.object({
  stream_id: z.string().trim().min(1),
  enabled: z.boolean().optional(),
  followers_only: z.boolean().optional(),
});

export async function GET(req: NextRequest): Promise<NextResponse> {
  const result = validateQuery(
    req,
    z.object({
      stream_id: z.string().trim().min(1),
      user_id: z.string().trim().min(1).optional(),
      viewer_id: z.string().trim().min(1).optional(),
    })
  );
  if (result instanceof NextResponse) return result;

  const enabled = chatFollowersOnlyMode.get(result.data.stream_id) ?? false;
  const viewerId = result.data.viewer_id ?? result.data.user_id;
  const followers =
    chatFollowers.get(result.data.stream_id) ?? new Set<string>();
  const isFollower = viewerId ? followers.has(viewerId) : false;
  const allowed = !enabled || isFollower;

  return NextResponse.json({
    stream_id: result.data.stream_id,
    enabled,
    followers_only: enabled,
    allowed,
    is_allowed: allowed,
    is_follower: isFollower,
  });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const result = await validateBody(req, modeSchema);
  if (result instanceof NextResponse) return result;

  const enabled = result.data.enabled ?? result.data.followers_only;
  if (enabled === undefined) {
    return NextResponse.json({ error: "enabled is required" }, { status: 400 });
  }

  chatFollowersOnlyMode.set(result.data.stream_id, enabled);
  return NextResponse.json({
    stream_id: result.data.stream_id,
    enabled,
    followers_only: enabled,
  });
}
