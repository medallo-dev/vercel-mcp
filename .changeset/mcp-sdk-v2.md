---
"@medallo-dev/vercel-mcp": major
---

Move to the MCP SDK v2 (`@modelcontextprotocol/server`) and `mcp-handler` 2, and drop `@modelcontextprotocol/sdk`.

Breaking: `VercelMcpToolDefinition.inputSchema` is now typed `VercelMcpToolInputSchema` (a Zod 4 object, classic or `zod/mini`, or a raw shape of Zod 4 schemas) instead of `ZodRawShapeCompat | unknown`, and Zod 3 schemas are no longer accepted. Consumers import `AuthInfo` from `@modelcontextprotocol/server`. JSON-RPC responses, tool JSON Schemas, validation messages and auth responses are unchanged. See `docs/migration.md`.
