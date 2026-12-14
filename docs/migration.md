---
title: Migrating from 0.0.x
summary: Upgrade a consumer from vercel-mcp 0.0.x (MCP SDK v1) to 1.0.0 (MCP SDK v2, mcp-handler 2).
audience:
  - human
  - agent
when_to_read: You are upgrading @medallo-dev/vercel-mcp from 0.0.x in a consumer repo.
prerequisites:
  - install.md
---

# Migrating from 0.0.x to 1.0.0

1.0.0 moves the package from the MCP SDK v1 (`@modelcontextprotocol/sdk`) to the MCP SDK v2 (`@modelcontextprotocol/server`) and from `mcp-handler` 1 to `mcp-handler` 2. The HTTP behavior does not change: the same JSON-RPC methods, the same tool JSON Schemas, the same validation messages, the same protocol version negotiation, and the same 401, 403 and 500 responses with the same `WWW-Authenticate` challenges.

## What you need to change

### 1. Dependencies

```bash
pnpm add @medallo-dev/vercel-mcp@^1.0.0 @modelcontextprotocol/server@^2 mcp-handler@^2 zod@^4.2.0
pnpm remove @modelcontextprotocol/sdk
```

`mcp-handler` 2 has `@modelcontextprotocol/server` as a required peer dependency. Keep `@modelcontextprotocol/sdk` only if your own code still needs something from it.

### 2. Imports

| 0.0.x | 1.0.0 |
| --- | --- |
| `import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js"` | `import type { AuthInfo } from "@modelcontextprotocol/server"` |
| `import { … } from "@modelcontextprotocol/sdk/types.js"` | `import { … } from "@modelcontextprotocol/server"` |

`getPublicOrigin`, `protectedResourceHandler` and `metadataCorsOptionsRequestHandler` keep their names and signatures in `mcp-handler` 2.

### 3. Tool `inputSchema` (breaking)

`VercelMcpToolDefinition.inputSchema` used to be typed `ZodRawShapeCompat | unknown`, so any value compiled. It is now `VercelMcpToolInputSchema`:

```typescript
type VercelMcpToolInputSchema =
  | z.core.$ZodObject
  | Record<string, z.core.$ZodType>;
```

- A Zod 4 object (`z.object`, `z.strictObject`, or `zod/mini`'s `object`) works as before.
- A raw shape of Zod 4 schemas (`{ job: z.string() }`) works as before.
- **A Zod 3 schema is no longer accepted.** At runtime, `tools/list` publishes an empty object schema and logs a `jsonrpc.tool.input_schema_unreadable` warning with the tool name, and every `tools/call` answers `Invalid tool input schema`. Move the tool to Zod 4.
- Anything else is now a type error instead of a runtime error.

## What stays the same

- `createMcpPostHandler`, `createJsonRpcHandler`, `withSupabaseMcpAuth` and their options.
- The OAuth error bodies (`{ "error": "invalid_token", "error_description": "…" }`) and status codes.
- Supported protocol versions: `2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05` and `2024-10-07`, with `2025-03-26` for an unknown version.
