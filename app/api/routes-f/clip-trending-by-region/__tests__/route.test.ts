import { NextRequest } from "next/server";
import { GET } from "../route";
import { clearClipViews, recordClipView, TRENDING_WINDOW_MS } from "../store";

function req(query: string) {
  return new NextRequest(`http://localhost/api/routes-f/clip-trending-by-region${query}`);
}

beforeEach(() => clearClipViews());

describe("GET clip-trending-by-region", () => {
  it("orders clips by views in the requested region", async () => {
    const now = Date.now();
    for (let i = 0; i < 3; i++) recordClipView("clip-a", "NG", now - i);
    for (let i = 0; i < 5; i++) recordClipView("clip-b", "NG", now - i);
    recordClipView("clip-c", "GH", now);

    const body = await (await GET(req("?region=NG"))).json();
    expect(body.region).toBe("NG");
    expect(body.clips).toEqual([
      { clip_id: "clip-b", views: 5 },
      { clip_id: "clip-a", views: 3 },
    ]);
  });

  it("breaks ties by clip id so the order is stable", async () => {
    recordClipView("clip-z", "US");
    recordClipView("clip-m", "US");
    const body = await (await GET(req("?region=US"))).json();
    expect(body.clips.map((c: { clip_id: string }) => c.clip_id)).toEqual(["clip-m", "clip-z"]);
  });

  it("ignores views older than the trailing 24 hours", async () => {
    recordClipView("old", "NG", Date.now() - TRENDING_WINDOW_MS - 1000);
    recordClipView("new", "NG");
    const body = await (await GET(req("?region=NG"))).json();
    expect(body.clips).toEqual([{ clip_id: "new", views: 1 }]);
  });

  it("respects limit and defaults to 10", async () => {
    for (let i = 0; i < 12; i++) recordClipView(`clip-${String(i).padStart(2, "0")}`, "NG");
    expect((await (await GET(req("?region=NG"))).json()).clips).toHaveLength(10);
    expect((await (await GET(req("?region=NG&limit=3"))).json()).clips).toHaveLength(3);
  });

  it("returns an empty list for a region with no views", async () => {
    const body = await (await GET(req("?region=JP"))).json();
    expect(body.clips).toEqual([]);
  });

  it("rejects a missing or malformed region with 400", async () => {
    expect((await GET(req(""))).status).toBe(400);
    expect((await GET(req("?region=nigeria"))).status).toBe(400);
    expect((await GET(req("?region=ng"))).status).toBe(400);
  });

  it("rejects an out-of-range or non-integer limit with 400", async () => {
    expect((await GET(req("?region=NG&limit=0"))).status).toBe(400);
    expect((await GET(req("?region=NG&limit=51"))).status).toBe(400);
    expect((await GET(req("?region=NG&limit=2.5"))).status).toBe(400);
    expect((await GET(req("?region=NG&limit=abc"))).status).toBe(400);
  });
});
