import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "@/lib/auth/verify-session";
import { GET, POST } from "../route";
import { clearBooks } from "../store";

jest.mock("@/lib/auth/verify-session", () => ({ verifySession: jest.fn() }));
const mockedVerify = verifySession as jest.Mock;

const URL_ = "http://localhost/api/routes-f/wallet-address-book";
const ADDR_A = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const ADDR_B = "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H";

function post(body: unknown) {
  return new NextRequest(URL_, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  clearBooks();
  mockedVerify.mockResolvedValue({ ok: true, userId: "user-w1" });
});

describe("wallet-address-book", () => {
  it("saves an address and lists it", async () => {
    const res = await POST(post({ label: "Rent", address: ADDR_A }));
    expect(res.status).toBe(201);
    const list = await (await GET(new NextRequest(URL_))).json();
    expect(list.entries).toHaveLength(1);
    expect(list.entries[0]).toMatchObject({ label: "Rent", address: ADDR_A });
  });

  it("rejects a value that is not a Stellar public key", async () => {
    expect((await POST(post({ label: "x", address: "0xabc" }))).status).toBe(
      400
    );
    expect(
      (await POST(post({ label: "x", address: ADDR_A.slice(1) + "S" }))).status
    ).toBe(400);
  });

  it("rejects a duplicate address", async () => {
    await POST(post({ label: "One", address: ADDR_A }));
    expect((await POST(post({ label: "Two", address: ADDR_A }))).status).toBe(
      409
    );
  });

  it("rejects an empty label", async () => {
    expect((await POST(post({ label: "   ", address: ADDR_B }))).status).toBe(
      400
    );
  });

  it("returns 401 without a session", async () => {
    mockedVerify.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });
    expect((await POST(post({ label: "x", address: ADDR_B }))).status).toBe(
      401
    );
  });
});
