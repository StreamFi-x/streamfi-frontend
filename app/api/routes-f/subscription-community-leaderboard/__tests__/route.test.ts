import { NextRequest } from "next/server";
import { GET } from "../route";
import { clearCommunities, putCommunity } from "../store";

const URL_ = "http://localhost/api/routes-f/subscription-community-leaderboard";

function get(query = "") {
  return GET(new NextRequest(`${URL_}${query}`));
}

beforeEach(() => {
  clearCommunities();
  putCommunity({ communityId: "c1", name: "Beta", subscriberCount: 5 });
  putCommunity({ communityId: "c2", name: "Alpha", subscriberCount: 5 });
  putCommunity({ communityId: "c3", name: "Gamma", subscriberCount: 40 });
});

describe("subscription-community-leaderboard", () => {
  it("ranks by subscriber count and breaks ties by name", async () => {
    const body = await (await get()).json();
    expect(body.leaderboard.map((r: { name: string }) => r.name)).toEqual(["Gamma", "Alpha", "Beta"]);
    expect(body.leaderboard[0]).toMatchObject({ rank: 1, subscriber_count: 40 });
  });

  it("honours limit", async () => {
    const body = await (await get("?limit=1")).json();
    expect(body.count).toBe(1);
    expect(body.leaderboard[0].name).toBe("Gamma");
  });

  it("rejects a limit above 50", async () => {
    expect((await get("?limit=51")).status).toBe(400);
  });

  it("rejects a non-integer limit", async () => {
    expect((await get("?limit=2.5")).status).toBe(400);
  });
});
