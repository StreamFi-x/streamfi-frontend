import { NextRequest } from "next/server";
import { GET } from "../route";

function makeGet(url: string): NextRequest {
  return new NextRequest(url, { method: "GET" });
}

describe("GET /api/routes-f/stream-interactive-overlay-result", () => {
  it("returns aggregated results with vote percentages", async () => {
    const res = await GET(
      makeGet(
        "http://localhost/api/routes-f/stream-interactive-overlay-result?overlay_id=overlay_open_1"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.overlay_id).toBe("overlay_open_1");
    expect(body.total_votes).toBe(10);
    expect(body.choices).toEqual([
      { label: "Red team", votes: 7, percentage: 70 },
      { label: "Blue team", votes: 3, percentage: 30 },
    ]);
  });

  it("returns 0% for every choice when there are no votes yet", async () => {
    const res = await GET(
      makeGet(
        "http://localhost/api/routes-f/stream-interactive-overlay-result?overlay_id=overlay_no_votes_1"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.total_votes).toBe(0);
    for (const choice of body.choices) {
      expect(choice.percentage).toBe(0);
    }
  });

  it("returns 404 for an unknown overlay_id", async () => {
    const res = await GET(
      makeGet(
        "http://localhost/api/routes-f/stream-interactive-overlay-result?overlay_id=does_not_exist"
      )
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 when overlay_id query param is missing", async () => {
    const res = await GET(
      makeGet("http://localhost/api/routes-f/stream-interactive-overlay-result")
    );
    expect(res.status).toBe(400);
  });
});
