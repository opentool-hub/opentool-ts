# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

OpenTool TypeScript SDK - A client and server SDK for OpenTool with JSON Spec Parser. This is a TypeScript implementation that provides both client and server capabilities for the OpenTool protocol, enabling communication between tools and LLMs through JSON-RPC over HTTP.

The project consists of a core SDK with client/server implementations and example applications demonstrating usage patterns.

## Development Commands

```bash
# Build the TypeScript project
npm run build

# Run example server (port 9627)
npm run dev:server

# Run example client
npm run dev:client

# Run tests
npm run test

# Clean build artifacts
npm run clean
```

## Architecture Overview

### Core Structure

- **src/models/** - Core OpenTool specification models (OpenTool, FunctionModel, Parameter, Return, Schema, Info)
- **src/client/** - HTTP client implementation with authentication and error handling
- **src/server/** - Express-based HTTP server with middleware and routing
- **src/tool/** - Abstract Tool interface that concrete implementations must extend
- **src/llm/** - LLM integration models (FunctionCall, ToolReturn)
- **src/dto.ts** - Data transfer objects for JSON-RPC communication
- **src/utils/** - Utilities for JSON loading and unique ID generation

### Key Components

**Tool Implementation Pattern:**
```typescript
export abstract class Tool {
  abstract call(name: string, args?: { [key: string]: any }): Promise<{ [key: string]: any }>;
  async load(): Promise<OpenTool | null> { return null; }
}
```

**Server Setup:**
- Uses Express with JSON middleware
- Optional API key authentication via Bearer tokens
- Default port 9627, prefix "/opentool"
- Routes: `/version`, `/call`, `/load`

**Client Setup:**
- Axios-based HTTP client
- Support for SSL/HTTP, custom hosts/ports
- Bearer token authentication
- JSON-RPC communication with error handling

### Important Dependencies

- `reflect-metadata` - Required import for decorator support
- `class-transformer` and `class-validator` - Object validation and transformation
- `express` - Server framework
- `axios` - HTTP client

### Example Usage Patterns

Server tools must extend the `Tool` abstract class and implement the `call` method. The optional `load` method can return OpenTool specification JSON.

Both client and server support API key authentication through constructor options. The server accepts an array of valid API keys, while the client uses a single API key.

Default configuration uses port 9627 and "/opentool" prefix, but both are configurable.

## Testing

The project uses Jest for testing. Tests are excluded from TypeScript compilation but can be run via `npm run test`.