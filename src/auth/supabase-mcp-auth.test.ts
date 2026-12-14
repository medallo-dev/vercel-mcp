import { beforeEach, describe, expect, it, vi } from "vitest";
import { withSupabaseMcpAuth } from "./supabase-mcp-auth.ts";

vi.mock("./jwt-validation.ts", () => ({
  getJwtValidationClient: vi.fn(),
}));

import { getJwtValidationClient } from "./jwt-validation.ts";

function mockUser(user: { id: string; email: string }) {
  vi.mocked(getJwtValidationClient).mockReturnValue({
    auth: {
      getUser: vi.fn(async () => ({ data: { user }, error: null })),
    },
  } as unknown as ReturnType<typeof getJwtValidationClient>);
}

function bearerRequest() {
  return new Request("https://example.com/mcp", {
    method: "POST",
    headers: { Authorization: "Bearer valid-jwt" },
  });
}

describe(withSupabaseMcpAuth, () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when auth required and token missing", async () => {
    const handler = withSupabaseMcpAuth(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
      { required: true, resourceUrl: "https://example.com" },
    );
    const req = new Request("https://example.com/mcp", { method: "POST" });
    const res = await handler(req);
    expect(res.status).toBe(401);
    expect(res.headers.get("WWW-Authenticate")).toContain("resource_metadata");
  });

  it("returns the OAuth error body and challenge for a missing token", async () => {
    const handler = withSupabaseMcpAuth(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
      { required: true, resourceUrl: "https://example.com/" },
    );
    const res = await handler(
      new Request("https://example.com/mcp", { method: "POST" }),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("Content-Type")).toBe("application/json");
    expect(res.headers.get("WWW-Authenticate")).toBe(
      'Bearer error="invalid_token", error_description="No authorization provided", resource_metadata="https://example.com/.well-known/oauth-protected-resource"',
    );
    expect(await res.json()).toEqual({
      error: "invalid_token",
      error_description: "No authorization provided",
    });
  });

  it("returns 403 insufficient_scope when a required scope is missing", async () => {
    mockUser({ id: "user-123", email: "a@b.com" });
    const handler = withSupabaseMcpAuth(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
      {
        required: true,
        resourceUrl: "https://example.com",
        requiredScopes: ["admin"],
      },
    );
    const res = await handler(bearerRequest());
    expect(res.status).toBe(403);
    expect(res.headers.get("WWW-Authenticate")).toBe(
      'Bearer error="insufficient_scope", error_description="Insufficient scope", resource_metadata="https://example.com/.well-known/oauth-protected-resource"',
    );
    expect(await res.json()).toEqual({
      error: "insufficient_scope",
      error_description: "Insufficient scope",
    });
  });

  it("returns 500 server_error when the handler throws", async () => {
    mockUser({ id: "user-123", email: "a@b.com" });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const handler = withSupabaseMcpAuth(
      () => {
        throw new Error("boom");
      },
      { required: true, resourceUrl: "https://example.com" },
    );
    const res = await handler(bearerRequest());
    consoleError.mockRestore();
    expect(res.status).toBe(500);
    expect(res.headers.get("WWW-Authenticate")).toBeNull();
    expect(await res.json()).toEqual({
      error: "server_error",
      error_description: "Internal Server Error",
    });
  });

  it("passes through without auth when not required", async () => {
    const handler = withSupabaseMcpAuth(
      (req) => new Response(JSON.stringify({ auth: req.auth ?? null })),
      { resourceUrl: "https://example.com" },
    );
    const res = await handler(
      new Request("https://example.com/mcp", { method: "POST" }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ auth: null });
  });

  it("sets req.auth when token verifies", async () => {
    vi.mocked(getJwtValidationClient).mockReturnValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: "user-123", email: "a@b.com" } },
          error: null,
        })),
      },
    } as unknown as ReturnType<typeof getJwtValidationClient>);

    let capturedAuth: unknown;
    const handler = withSupabaseMcpAuth(
      (req) => {
        capturedAuth = req.auth;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
      { required: true, resourceUrl: "https://example.com" },
    );
    const req = new Request("https://example.com/mcp", {
      method: "POST",
      headers: { Authorization: "Bearer valid-jwt" },
    });
    const res = await handler(req);
    expect(res.status).toBe(200);
    expect(capturedAuth).toMatchObject({
      token: "valid-jwt",
      clientId: "user-123",
      scopes: ["mcp"],
    });
  });
});
