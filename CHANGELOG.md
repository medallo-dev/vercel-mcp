# @medallo-dev/vercel-mcp

## 0.1.0

### Minor Changes

- d68608e: Move to the MCP SDK v2 (`@modelcontextprotocol/server`) and `mcp-handler` 2, and drop `@modelcontextprotocol/sdk`.

  Breaking: `VercelMcpToolDefinition.inputSchema` is now typed `VercelMcpToolInputSchema` (a Zod 4 object, classic or `zod/mini`, or a raw shape of Zod 4 schemas) instead of `ZodRawShapeCompat | unknown`, and Zod 3 schemas are no longer accepted. Consumers import `AuthInfo` from `@modelcontextprotocol/server`. JSON-RPC responses, tool JSON Schemas, validation messages and auth responses are unchanged. See `docs/migration.md`.

## 0.0.2

### Patch Changes

- 92fa3bb: Relicense under MIT and publish as an open-source package. Adds LICENSE to the published tarball.

## 0.0.1

### Patch Changes

- 06e3253: Publish
