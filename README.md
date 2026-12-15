# OpenTool TypeScript SDK

[![NPM Version](https://img.shields.io/npm/v/opentool-ts)](https://www.npmjs.com/package/opentool-ts)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)](https://www.typescriptlang.org/)

A TypeScript implementation of the OpenTool SDK, providing client and server capabilities for the OpenTool protocol.

This package focuses on the OpenTool protocol and does not include an OpenTool daemon management client.

## Installation

```bash
npm install opentool-ts
```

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

- Default port: `9627`
- Built-in CLI flags: `--opentoolServerTag`, `--opentoolServerHost`, `--opentoolServerPort`, and repeatable `--opentoolServerApiKeys`
- Both client and server support custom ports
