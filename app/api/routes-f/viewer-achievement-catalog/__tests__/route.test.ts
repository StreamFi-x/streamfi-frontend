import { NextRequest } from "next/server";
import { GET } from "../route";
import { ACHIEVEMENTS } from "../seed";

function getReq(qs = ""): NextRequest {
  return new NextRequest(`http://localhost/api/routes-f/viewer-achievement-catalog${qs}`);
}

describe("viewer-achievement-catalog", () => {
  it("returns the full catalog with no filter", async () => {
    const res = await GET(getReq());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.achievements).toHaveLength(ACHIEVEMENTS.length);
  });

  it("filters by a valid category", async () => {
    const res = await GET(getReq("?category=tipping"));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.achievements.length).toBeGreaterThan(0);
    expect(
      body.achievements.every((a: { category: string }) => a.category === "tipping")
    ).toBe(true);
  });

  it("400s on an invalid category", async () => {
    const res = await GET(getReq("?category=not-real"));
    expect(res.status).toBe(400);
  });

  it("each achievement has the expected shape", async () => {
    const res = await GET(getReq());
    const body = await res.json();
    for (const a of body.achievements) {
      expect(typeof a.id).toBe("string");
      expect(typeof a.name).toBe("string");
      expect(typeof a.description).toBe("string");
      expect(typeof a.category).toBe("string");
      expect(typeof a.icon).toBe("string");
    }
  });
});
