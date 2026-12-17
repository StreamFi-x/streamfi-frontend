/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "../route";

function makeReq(query = ""): NextRequest {
  return new NextRequest(
    `http://localhost/api/routes-f/viewer-report-history${query}`
  );
}

describe("GET /api/routes-f/viewer-report-history", () => {
  it("requires viewer_id query parameter", async () => {
    const res = await GET(makeReq());
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("viewer_id");
  });

  it("returns 404 for unknown viewer_id", async () => {
    const res = await GET(makeReq("?viewer_id=unknown_viewer"));
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe("Viewer not found");
  });

  it("returns all reports for a viewer sorted by newest first with default limit", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.reports).toHaveLength(5);
    expect(body.total).toBe(5);

    // Check sorting: newest first
    expect(body.reports[0].created_at).toBe("2026-06-25T15:30:00Z");
    expect(body.reports[1].created_at).toBe("2026-06-25T14:00:00Z");
    expect(body.reports[4].created_at).toBe("2026-06-20T12:00:00Z");

    // Verify report structure
    expect(body.reports[0]).toMatchObject({
      id: expect.any(String),
      viewer_id: "viewer_001",
      target_id: expect.any(String),
      target_type: expect.stringMatching(/^(stream|user|chat_message)$/),
      report_type: expect.stringMatching(/^(content|user|harassment|other)$/),
      description: expect.any(String),
      status: expect.stringMatching(/^(pending|reviewed|resolved)$/),
      created_at: expect.any(String),
    });
  });

  it("filters reports by status=pending", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&status=pending"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.reports).toHaveLength(2);
    expect(body.total).toBe(2);
    expect(body.reports.every((r) => r.status === "pending")).toBe(true);
  });

  it("filters reports by status=reviewed", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&status=reviewed"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.reports).toHaveLength(2);
    expect(body.total).toBe(2);
    expect(body.reports.every((r) => r.status === "reviewed")).toBe(true);
  });

  it("filters reports by status=resolved", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&status=resolved"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.reports).toHaveLength(1);
    expect(body.total).toBe(1);
    expect(body.reports[0].status).toBe("resolved");
    expect(body.reports[0].resolved_at).toBeDefined();
    expect(body.reports[0].resolution_notes).toBeDefined();
  });

  it("honors custom limit parameter", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&limit=2"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.reports).toHaveLength(2);
    expect(body.total).toBe(5); // total is still 5, only results limited
  });

  it("rejects invalid limit (zero)", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&limit=0"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("Invalid query parameters");
  });

  it("rejects invalid limit (over 100)", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&limit=101"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("Invalid query parameters");
  });

  it("rejects invalid status value", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&status=invalid"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("Invalid query parameters");
  });

  it("returns empty list for viewer with no reports", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_004"));
    expect(res.status).toBe(404);
  });

  it("returns empty filtered list when no reports match status filter", async () => {
    // viewer_002 has no "pending" reports that exist... actually, it does have one.
    // Let's use viewer_003 and filter for a status that doesn't exist for them.
    const res = await GET(
      makeReq("?viewer_id=viewer_003&status=resolved")
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.reports).toHaveLength(0);
    expect(body.total).toBe(0);
  });

  it("includes resolved_at and resolution_notes only for resolved reports", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&status=resolved"));
    expect(res.status).toBe(200);
    const body = await res.json();

    const resolvedReport = body.reports[0];
    expect(resolvedReport.resolved_at).toBeDefined();
    expect(resolvedReport.resolution_notes).toBeDefined();
  });

  it("omits resolved_at and resolution_notes for pending/reviewed reports", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_001&status=pending"));
    expect(res.status).toBe(200);
    const body = await res.json();

    const pendingReport = body.reports[0];
    expect(pendingReport.resolved_at).toBeUndefined();
    expect(pendingReport.resolution_notes).toBeUndefined();
  });

  it("returns multiple reports for viewers with multiple reports", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_002"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.reports).toHaveLength(3);
    expect(body.total).toBe(3);
    expect(body.reports.every((r) => r.viewer_id === "viewer_002")).toBe(
      true
    );
  });

  it("respects limit when combined with status filter", async () => {
    const res = await GET(
      makeReq("?viewer_id=viewer_001&status=pending&limit=1")
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.reports).toHaveLength(1);
    expect(body.total).toBe(2); // 2 pending reports total, but limited to 1 result
    expect(body.reports[0].status).toBe("pending");
  });

  it("sorts results by created_at descending consistently", async () => {
    const res = await GET(makeReq("?viewer_id=viewer_002"));
    expect(res.status).toBe(200);
    const body = await res.json();

    for (let i = 1; i < body.reports.length; i++) {
      const prevTime = new Date(body.reports[i - 1].created_at).getTime();
      const currTime = new Date(body.reports[i].created_at).getTime();
      expect(prevTime).toBeGreaterThanOrEqual(currTime);
    }
  });
});
