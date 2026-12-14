import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import * as zm from "zod/mini";
import { mcpVercelLogger } from "../logging/logger-vercel.ts";
import {
  listToolsForMcpList,
  type VercelMcpServerDefinition,
  type VercelMcpToolDefinition,
  type VercelMcpToolInputSchema,
  validateToolArgs,
} from "./handle-json-rpc.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

const reportTool: VercelMcpToolDefinition = {
  name: "get_report",
  description: "Read a report",
  inputSchema: z.strictObject({
    job: z.enum(["meta", "caballero"]).describe("Project"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u, "Use YYYY-MM-DD"),
    limit: z.number().int().min(1).max(50).optional(),
    includeNotes: z.boolean().default(false),
  }),
};

const emptyTool: VercelMcpToolDefinition = {
  name: "ping_app",
  inputSchema: z.object({}),
};

function serverWith(
  tools: VercelMcpToolDefinition[],
): VercelMcpServerDefinition {
  return {
    name: "schema-test",
    version: "1.0.0",
    async listTools() {
      return tools;
    },
    async callTool() {
      return { content: [{ type: "text", text: "unused" }] };
    },
  };
}

describe(listToolsForMcpList, () => {
  it("publishes a Zod object as a JSON Schema", async () => {
    const [tool] = await listToolsForMcpList(
      serverWith([reportTool]),
      undefined,
    );
    expect(tool?.inputSchema).toMatchInlineSnapshot(`
      {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "additionalProperties": false,
        "properties": {
          "date": {
            "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
            "type": "string",
          },
          "includeNotes": {
            "default": false,
            "type": "boolean",
          },
          "job": {
            "description": "Project",
            "enum": [
              "meta",
              "caballero",
            ],
            "type": "string",
          },
          "limit": {
            "maximum": 50,
            "minimum": 1,
            "type": "integer",
          },
        },
        "required": [
          "job",
          "date",
        ],
        "type": "object",
      }
    `);
  });

  it("warns when a tool's input schema can't be read", async () => {
    const warn = vi.spyOn(mcpVercelLogger, "warn");
    const zod3Like = { _def: { typeName: "ZodObject" }, shape: {} };
    const [tool] = await listToolsForMcpList(
      serverWith([
        reportTool,
        {
          name: "legacy_tool",
          inputSchema: zod3Like as unknown as VercelMcpToolInputSchema,
        },
      ]),
      undefined,
    );
    expect(tool?.name).toBe("get_report");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "jsonrpc.tool.input_schema_unreadable",
        tool: "legacy_tool",
      }),
      expect.any(String),
    );
  });

  it("does not warn for readable schemas", async () => {
    const warn = vi.spyOn(mcpVercelLogger, "warn");
    await listToolsForMcpList(serverWith([reportTool, emptyTool]), undefined);
    expect(warn).not.toHaveBeenCalled();
  });

  it("publishes an empty object schema", async () => {
    const [tool] = await listToolsForMcpList(
      serverWith([emptyTool]),
      undefined,
    );
    expect(tool?.inputSchema).toMatchInlineSnapshot(`
      {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "properties": {},
        "type": "object",
      }
    `);
  });
});

describe(validateToolArgs, () => {
  it("accepts valid arguments and applies defaults", async () => {
    const out = await validateToolArgs(reportTool, {
      job: "meta",
      date: "2026-12-14",
    });
    expect(out).toEqual({
      ok: true,
      data: { job: "meta", date: "2026-12-14", includeNotes: false },
    });
  });

  it("reports invalid arguments", async () => {
    const out = await validateToolArgs(reportTool, {
      job: "thibaut",
      date: "14/12/2026",
    });
    expect(out).toMatchInlineSnapshot(`
      {
        "message": "[
        {
          "code": "invalid_value",
          "values": [
            "meta",
            "caballero"
          ],
          "path": [
            "job"
          ],
          "message": "Invalid option: expected one of \\"meta\\"|\\"caballero\\""
        },
        {
          "origin": "string",
          "code": "invalid_format",
          "format": "regex",
          "pattern": "/^\\\\d{4}-\\\\d{2}-\\\\d{2}$/u",
          "path": [
            "date"
          ],
          "message": "Use YYYY-MM-DD"
        }
      ]",
        "ok": false,
      }
    `);
  });

  it("rejects unknown keys on a strict object", async () => {
    const out = await validateToolArgs(reportTool, {
      job: "meta",
      date: "2026-12-14",
      extra: 1,
    });
    expect(out).toMatchInlineSnapshot(`
      {
        "message": "[
        {
          "code": "unrecognized_keys",
          "keys": [
            "extra"
          ],
          "path": [],
          "message": "Unrecognized key: \\"extra\\""
        }
      ]",
        "ok": false,
      }
    `);
  });

  it("accepts a raw Zod shape", async () => {
    const rawShapeTool: VercelMcpToolDefinition = {
      name: "raw_shape",
      inputSchema: { job: z.string() },
    };
    expect(await validateToolArgs(rawShapeTool, { job: "meta" })).toEqual({
      ok: true,
      data: { job: "meta" },
    });
    const [tool] = await listToolsForMcpList(
      serverWith([rawShapeTool]),
      undefined,
    );
    expect(tool?.inputSchema).toMatchInlineSnapshot(`
      {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "properties": {
          "job": {
            "type": "string",
          },
        },
        "required": [
          "job",
        ],
        "type": "object",
      }
    `);
  });

  it("accepts a zod/mini object", async () => {
    const miniTool: VercelMcpToolDefinition = {
      name: "mini_object",
      inputSchema: zm.object({ job: zm.string() }),
    };
    expect(await validateToolArgs(miniTool, { job: "meta" })).toEqual({
      ok: true,
      data: { job: "meta" },
    });
    const invalid = await validateToolArgs(miniTool, { job: 1 });
    expect(invalid.ok).toBe(false);
    const [tool] = await listToolsForMcpList(serverWith([miniTool]), undefined);
    expect(tool?.inputSchema).toEqual({
      $schema: "http://json-schema.org/draft-07/schema#",
      type: "object",
      properties: { job: { type: "string" } },
      required: ["job"],
    });
  });

  it("rejects a schema that is not a Zod object", async () => {
    const out = await validateToolArgs(
      {
        name: "bad",
        inputSchema: "not a schema" as unknown as VercelMcpToolInputSchema,
      },
      {},
    );
    expect(out).toEqual({ ok: false, message: "Invalid tool input schema" });
  });
});
