import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateBody } from "@/app/api/routes-f/_lib/validate";

export interface CategorySuggestionVoteState {
  upvotes: number;
  downvotes: number;
  voters: Set<string>;
}

export const streamCategorySuggestionVotes = new Map<
  string,
  CategorySuggestionVoteState
>();

const voteSchema = z
  .object({
    suggestion_id: z.string().trim().min(1).optional(),
    category_suggestion_id: z.string().trim().min(1).optional(),
    voter_id: z.string().trim().min(1).optional(),
    viewer_id: z.string().trim().min(1).optional(),
    user_id: z.string().trim().min(1).optional(),
    vote: z
      .union([
        z.enum(["up", "down", "upvote", "downvote"]),
        z.boolean(),
        z.union([z.literal(1), z.literal(-1)]),
      ])
      .optional(),
    vote_type: z.enum(["up", "down", "upvote", "downvote"]).optional(),
    direction: z.enum(["up", "down", "upvote", "downvote"]).optional(),
  })
  .passthrough();

function getVote(body: z.infer<typeof voteSchema>): "up" | "down" | null {
  if (typeof body.vote === "boolean") return body.vote ? "up" : "down";
  if (body.vote === 1) return "up";
  if (body.vote === -1) return "down";
  const value = body.vote ?? body.vote_type ?? body.direction;
  if (value === "up" || value === "upvote") return "up";
  if (value === "down" || value === "downvote") return "down";
  return null;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const result = await validateBody(req, voteSchema);
  if (result instanceof NextResponse) return result;

  const body = result.data;
  const suggestionId = body.suggestion_id ?? body.category_suggestion_id;
  if (!suggestionId) {
    return NextResponse.json(
      { error: "suggestion_id is required" },
      { status: 400 }
    );
  }

  const vote = getVote(body);
  if (!vote) {
    return NextResponse.json(
      { error: "vote must be 'up' or 'down'" },
      { status: 400 }
    );
  }

  const voterId =
    body.voter_id ?? body.viewer_id ?? body.user_id ?? "anonymous";
  const state =
    streamCategorySuggestionVotes.get(suggestionId) ??
    ({
      upvotes: 0,
      downvotes: 0,
      voters: new Set<string>(),
    } as CategorySuggestionVoteState);

  if (state.voters.has(voterId)) {
    return NextResponse.json(
      { error: "This voter has already voted on this suggestion" },
      { status: 409 }
    );
  }

  state.voters.add(voterId);
  if (vote === "up") state.upvotes += 1;
  else state.downvotes += 1;
  streamCategorySuggestionVotes.set(suggestionId, state);

  return NextResponse.json(
    {
      suggestion_id: suggestionId,
      vote,
      upvotes: state.upvotes,
      downvotes: state.downvotes,
      total_votes: state.upvotes + state.downvotes,
    },
    { status: 201 }
  );
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const suggestionId = new URL(req.url).searchParams.get("suggestion_id");
  if (!suggestionId) {
    return NextResponse.json(
      { error: "suggestion_id is required" },
      { status: 400 }
    );
  }

  const state = streamCategorySuggestionVotes.get(suggestionId);
  const upvotes = state?.upvotes ?? 0;
  const downvotes = state?.downvotes ?? 0;
  return NextResponse.json({
    suggestion_id: suggestionId,
    upvotes,
    downvotes,
    total_votes: upvotes + downvotes,
  });
}
