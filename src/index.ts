import 'reflect-metadata';

// Models
export { FunctionModel } from './models/function-model';
export { Info } from './models/info';
export { OpenTool } from './models/opentool';
export { Parameter } from './models/parameter';
export { Return } from './models/return';
export { Schema, SchemaType, SchemasSingleton } from './models/schema';

// DTOs
export {
  VersionDto,
  StatusInfo,
  StatusType,
  JsonRPCHttpRequestBody,
  JsonRPCHttpResponseBody,
  JsonRPCHttpResponseBodyError,
  JSONRPC_VERSION,
  DEFAULT_PORT,
  DEFAULT_PREFIX,
  DEFAULT_TOOL_TAG,
  DEFAULT_TOOL_HOST,
  DEFAULT_TOOL_PORT,
  CLI_ARGUMENT_TAG,
  CLI_ARGUMENT_HOST,
  CLI_ARGUMENT_PORT,
  CLI_ARGUMENT_APIKEYS
} from './dto';

// LLM Models
export { FunctionCall, ToolReturn } from './llm/model';

// Client
export { Client, OpenToolClient } from './client/opentool-client';
export {
  ResponseNullException,
  ErrorNullException,
  OpenToolServerUnauthorizedException,
  OpenToolServerNoAccessException,
  OpenToolServerCallException,
  CallStoppedException
} from './client/exception';

// Server
export { Server, OpenToolServer } from './server/opentool-server';
export { Controller } from './server/controller';
export { opentoolRoutes } from './server/route';
export { checkAuthorization } from './server/middleware';
export { CliArguments } from './server/cli-arguments';
export { CliTool } from './server/cli-tool';

// Tool
export { Tool } from './tool/tool';
export { EventType } from './tool/model';
export {
  FunctionNotSupportedException,
  InvalidArgumentsException,
  ToolBreakException,
  JsonParserException
} from './tool/exception';

// Utils
export { OpenToolJsonLoader } from './utils/json-loader';
export { uniqueId, testUniqueId } from './utils/unique-id-generator';

// Daemon
export {
  DaemonClient,
  DAEMON_API_KEY_HEADER,
  DAEMON_DEFAULT_PORT,
  DAEMON_DEFAULT_PREFIX,
} from './daemon/client';
export {
  CommandResultDto,
  DaemonVersionDto,
  EventMessageDto,
  OpenToolServerDto,
  ToolDto,
  ToolIdDto,
  ToolLifecycleEventDto,
  ToolLifecycleEventType,
  ToolServerDto,
  ToolWithApiKeyDto,
} from './daemon/dto';
