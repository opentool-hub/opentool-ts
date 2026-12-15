# OpenTool TypeScript SDK

[![NPM Version](https://img.shields.io/npm/v/opentool-ts)](https://www.npmjs.com/package/opentool-ts)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)](https://www.typescriptlang.org/)

[中文](https://github.com/opentool-hub/opentool-ts/blob/main/README-zh_CN.md) · [GitHub](https://github.com/opentool-hub/opentool-ts) · [OpenTool specification](https://github.com/opentool-hub/opentool-spec)

Use the TypeScript SDK to host and call OpenTool 2.0.0 tools, stream results over SSE and validate JSON Schemas.

## Installation

```bash
npm install opentool-ts
```

## Upgrading from 3.x to 4.0

- The default port changes from `9627` to `17001` and the default server tag from `latest` to `N/A`. Pass `{ port: 9627 }` to the client or `--opentoolServerPort 9627` to the CLI when connecting to an existing deployment on that port.
- Set `"opentool": "2.0.0"` in tool documents. Calls use `"jsonrpc": "2.0"` and string IDs. Return an object such as `{"value": 2}` and echo the request ID in the response. Read `status` from the stop response. The `serverId` field is removed.
- Handle exceptions from `load()` for authentication, transport, and parsing failures. Only a 404 response with code `TOOL_NOT_FOUND` returns `null`.
- Use `Schema.fromJson()` to construct a schema and `toJson()` to serialize it. Schema fields are now getters. Omitted parameter flags default to `required: false`.
- Await all work in the tool's `streamCall()`. Emit `data` or `error` through the callback. The server writes `start` and automatically sends `done` on success.

## Upgrading from 2.x

Version 3 removes the `opentool-ts/opentool-daemon` entry point and the daemon client exports, including `DaemonClient`. Starting a server no longer registers it with a daemon. If your deployment relies on registration, handle it in the process that manages the server.

Use the package root or a public subpath such as `opentool-ts/opentool-server` instead of importing from `dist/src`. Published packages include the compiled JavaScript and TypeScript declarations.

## Server Example

```typescript
import 'reflect-metadata';
import { CliArguments, CliTool, OpenToolServer } from 'opentool-ts/opentool-server';
import { MockTool } from './mock-tool';

const cliArguments = new CliArguments(process.argv.slice(2))
  .addCustomMultiOption('seed');

const tool: CliTool = new MockTool();
const server = new OpenToolServer(tool, '0.0.1', {
  cliArguments
});

await server.start();
```

Supported CLI flags:

- `--opentoolServerTag`
- `--opentoolServerHost`
- `--opentoolServerPort`
- `--opentoolServerApiKeys` (repeatable)

### Client Example

```typescript
import 'reflect-metadata';
import { Client, OpenToolClient, FunctionCall, ToolReturn, VersionDto, OpenTool } from 'opentool-ts/opentool-client';

const client: Client = new OpenToolClient({
  apiKey: "your-api-key"
});

try {
  const version: VersionDto = await client.version();
  console.log(version.toJson());

  const functionCall = new FunctionCall("callId-0", "count", {});
  const result: ToolReturn = await client.call(functionCall);
  console.log(result.toJson());

  const openTool: OpenTool | null = await client.load();
  console.log(openTool?.toJson());
} catch (error) {
  console.error('Client error:', error);
}
```

## Configuration

- Default port: `17001`
- Built-in CLI flags: `--opentoolServerTag`, `--opentoolServerHost`, `--opentoolServerPort`, and repeatable `--opentoolServerApiKeys`
- Both client and server support custom ports

## OpenTool 2.0.0

Use `"opentool": "2.0.0"` for documents and `"jsonrpc": "2.0"` for calls. The default server tag is `N/A`. Only HTTP 404 with `TOOL_NOT_FOUND` yields `null` from `load()`. Other failures propagate. Await all emitted data before returning from `streamCall`. The SDK sends lowercase `start`, `data`, then `done` on success or a terminal `error`.

`Schema.fromJson(value)` accepts objects and booleans. Draft 2020-12 is the default. Use `schema.isValid(input)` to check an instance. Pass `true` as the second argument to `isValid` or `validate` to enable format assertions. `toJson()` preserves references and extensions. Pass a synchronous URI resolver as the second argument to `OpenTool.fromJson` for external references.
