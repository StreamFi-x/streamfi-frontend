/**
 * DELETE /api/routes-f/wallet-address-book-remove (#2169)
 *
 * Removes a saved address from the authenticated user's wallet address book.
 * Ownership is scoped to the caller's own session (not a caller-supplied id),
 * same model as follow-delete.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySession } from "@/lib/auth/verify-session";
import { validateBody } from "@/app/api/routes-f/_lib/validate";
import { removeAddress, AddressBookEntryNotFoundError, NotAddressOwnerError } from "./store";

const removeSchema = z.object({
  entry_id: z.string().min(1),
});

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const session = await verifySession(req);
  if (!session.ok) {
    return session.response;
  }

  const bodyResult = await validateBody(req, removeSchema);
  if (bodyResult instanceof NextResponse) {
    return bodyResult;
  }

  const { entry_id } = bodyResult.data;

  try {
    const removed = removeAddress(session.userId, entry_id);
    return NextResponse.json({ removed }, { status: 200 });
  } catch (error) {
    if (error instanceof AddressBookEntryNotFoundError) {
      return NextResponse.json({ error: "Address book entry not found" }, { status: 404 });
    }
    if (error instanceof NotAddressOwnerError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw error;
  }
}
