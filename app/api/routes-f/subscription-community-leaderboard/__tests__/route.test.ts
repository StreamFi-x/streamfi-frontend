import { NextRequest } from "next/server";
import { GET } from "../route";

const URL_ = "http://localhost/api/routes-f/subscription-community-leaderboard";

// Seeded in ../seedData.ts
const RAIDERS = "3f2b8c1e-7a4d-4c2e-9b1a-1d2e3f4a5b6c";
const EMPTY = "c4e5f6a7-b8c9-4d0e-a1f2-a3b4c5d6e7f8";
const UNKNOWN = "11111111-2222-4333-8444-555555555555";

function get(query: string) {
  return GET(new NextRequest(`${URL_}${query}`));
}

describe("subscription-community-leaderboard", () => {
  it("ranks members by points and breaks ties by username", async () => {
    const res = await get(`?community_id=${RAIDERS}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      community_id: RAIDERS,
      community_name: "Pixel Raiders",
      count: 5,
    });
    expect(
      body.leaderboard.map((r: { username: string }) => r.username)
    ).toEqual(["nova", "rune", "sage", "tide", "quill"]);
    expect(body.leaderboard[0]).toEqual({
      rank: 1,
      user_id: "user_nova",
      username: "nova",
      points: 480,
    });
    expect(body.leaderboard.map((r: { rank: number }) => r.rank)).toEqual([
      1, 2, 3, 4, 5,
    ]);
  });

  it("honours limit", async () => {
    const body = await (await get(`?community_id=${RAIDERS}&limit=2`)).json();
    expect(body.count).toBe(2);
    expect(
      body.leaderboard.map((r: { username: string }) => r.username)
    ).toEqual(["nova", "rune"]);
  });

  it("returns every member when limit is larger than the community", async () => {
    const body = await (await get(`?community_id=${RAIDERS}&limit=50`)).json();
    expect(body.count).toBe(5);
  });

  it("returns an empty leaderboard for a community with no members", async () => {
    const res = await get(`?community_id=${EMPTY}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ count: 0, leaderboard: [] });
  });

  it("returns 404 for an unknown community", async () => {
    const res = await get(`?community_id=${UNKNOWN}`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Community not found" });
  });

  it("rejects a missing community_id", async () => {
    expect((await get("")).status).toBe(400);
  });

  it("rejects a community_id that is not a UUID", async () => {
    expect((await get("?community_id=not-a-uuid")).status).toBe(400);
  });

  it.each(["0", "51", "2.5", "abc", ""])("rejects limit=%p", async limit => {
    expect((await get(`?community_id=${RAIDERS}&limit=${limit}`)).status).toBe(
      400
    );
  });
});
