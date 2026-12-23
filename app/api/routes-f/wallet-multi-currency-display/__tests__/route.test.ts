import { NextRequest } from "next/server";
import { GET, POST } from "../route";
import { SEED_BALANCES } from "../store";

const BASE = "http://localhost/api/routes-f/wallet-multi-currency-display";

function getReq(wallet?: string, currencies?: string) {
  const url = new URL(BASE);
  if (wallet) url.searchParams.set("wallet", wallet);
  if (currencies) url.searchParams.set("currencies", currencies);
  return new NextRequest(url.toString());
}

function postReq(body: unknown) {
  return new NextRequest(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("GET wallet-multi-currency-display", () => {
  it("returns balances for a known wallet", async () => {
    const res = await GET(getReq("GVIEWERALPHA"));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.wallet).toBe("GVIEWERALPHA");
    expect(Array.isArray(data.balances)).toBe(true);
    expect(data.balances.length).toBeGreaterThan(0);
    expect(data.total_usd).toBeGreaterThan(0);
  });

  it("filters currencies when provided", async () => {
    const res = await GET(getReq("GVIEWERALPHA", "XLM,USDC"));
    const data = await res.json();
    expect(data.balances.length).toBe(2);
    const codes = data.balances.map((b: { currency: string }) => b.currency);
    expect(codes).toContain("XLM");
    expect(codes).toContain("USDC");
  });

  it("returns 404 for unknown wallet", async () => {
    const res = await GET(getReq("GUNKNOWN"));
    expect(res.status).toBe(404);
  });

  it("returns 400 when wallet missing", async () => {
    const res = await GET(getReq());
    expect(res.status).toBe(400);
  });
});

describe("POST wallet-multi-currency-display", () => {
  it("returns balances for a known wallet", async () => {
    const res = await POST(postReq({ wallet: "GVIEWERBETA" }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.wallet).toBe("GVIEWERBETA");
  });

  it("returns 400 for missing wallet", async () => {
    const res = await POST(postReq({}));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid JSON", async () => {
    const req = new NextRequest(BASE, { method: "POST", body: "not-json" });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 404 for unknown wallet", async () => {
    const res = await POST(postReq({ wallet: "GUNKNOWN" }));
    expect(res.status).toBe(404);
  });
});
