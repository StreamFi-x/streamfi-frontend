/**
 * GET  /api/routes-f/wallet-address-book
 *   Lists the viewer's saved Stellar addresses.
 * POST /api/routes-f/wallet-address-book
 *   Body: { label: string 1..40, address: Stellar public key (G..., 56 chars) }
 *   201 with the entry. 400 for bad input, 401 without a session,
 *   409 for a duplicate address or when the book is full (100 entries).
 */
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { MAX_ENTRIES_PER_USER, addEntry, listEntries } from "./store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STELLAR_PUBLIC_KEY = /^G[A-Z2-7]{55}$/;

const bodySchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "label is required")
    .max(40, "label must be at most 40 characters"),
  address: z
    .string()
    .regex(
      STELLAR_PUBLIC_KEY,
      "address must be a Stellar public key starting with G"
    ),
});

export async function GET(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;
  return NextResponse.json({ entries: listEntries(session.userId) });
}

export async function POST(req: NextRequest) {
  const session = await verifySession(req);
  if (!session.ok) return session.response;

  const parsed = await validateBody(req, bodySchema);
  if (parsed instanceof NextResponse) return parsed;

  const existing = listEntries(session.userId);
  if (existing.some(e => e.address === parsed.data.address)) {
    return NextResponse.json(
      { error: "This address is already saved" },
      { status: 409 }
    );
  }
  if (existing.length >= MAX_ENTRIES_PER_USER) {
    return NextResponse.json(
      {
        error: `The address book holds at most ${MAX_ENTRIES_PER_USER} entries`,
      },
      { status: 409 }
    );
  }

  const entry = {
    entryId: randomUUID(),
    label: parsed.data.label,
    address: parsed.data.address,
  };
  addEntry(session.userId, entry);
  return NextResponse.json(entry, { status: 201 });
}
