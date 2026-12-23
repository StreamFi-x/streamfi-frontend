import { NextRequest } from "next/server";
import { GET, POST } from "../wallet-multi-currency-display/route";

const BASE = "http://localhost/api/routes-f/wallet-multi-currency-display";

function getReq(wallet?: string) {
  return new NextRequest(wallet ? `${BASE}?wallet=${wallet}` : BASE);
}

function postReq(body: unknown) {
  return new NextRequest(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("wallet-multi-currency-display", () => {
  it("GET success", async () => {
    const res = await GET(getReq("GVIEWERALPHA"));
    expect(res.status).toBe(200);
  });

  it("GET failure missing wallet", async () => {
    const res = await GET(getReq());
    expect(res.status).toBe(400);
  });

  it("POST success", async () => {
    const res = await POST(postReq({ wallet: "GVIEWERALPHA" }));
    expect(res.status).toBe(200);
  });

  it("POST failure invalid json", async () => {
    const req = new NextRequest(BASE, { method: "POST", body: "bad" });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
