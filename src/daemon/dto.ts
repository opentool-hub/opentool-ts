import { ToolReturn } from '../llm/model';

export class DaemonVersionDto {
  name: string;
  version: string;

  constructor(name: string, version: string) {
    this.name = name;
    this.version = version;
  }

  static fromJson(json: any): DaemonVersionDto {
    return new DaemonVersionDto(json.name, json.version);
  }

  toJson(): any {
    return {
      name: this.name,
      version: this.version,
    };
  }
}

export class OpenToolServerDto {
  id: string;
  alias: string;
  registry: string;
  repo: string;
  name: string;
  tag: string;

  constructor(id: string, alias: string, registry: string, repo: string, name: string, tag: string) {
    this.id = id;
    this.alias = alias;
    this.registry = registry;
    this.repo = repo;
    this.name = name;
    this.tag = tag;
  }

  static fromJson(json: any): OpenToolServerDto {
    return new OpenToolServerDto(json.id, json.alias, json.registry, json.repo, json.name, json.tag);
  }
}

export class EventMessageDto {
  message: string;

  constructor(message: string) {
    this.message = message;
  }

  static fromJson(json: any): EventMessageDto {
    return new EventMessageDto(json.message);
  }
}

export class CommandResultDto {
  command: string;
  output?: string;
  error?: string;

  constructor(command: string, output?: string, error?: string) {
    this.command = command;
    this.output = output;
    this.error = error;
  }

  static fromJson(json: any): CommandResultDto {
    return new CommandResultDto(json.command, json.output, json.error);
  }

  toJson(): any {
    return {
      command: this.command,
      ...(this.output !== undefined ? { output: this.output } : {}),
      ...(this.error !== undefined ? { error: this.error } : {}),
    };
  }
}

export class ToolServerDto {
  repo: string;
  name: string;
  tag: string;

  constructor(repo: string, name: string, tag: string) {
    this.repo = repo;
    this.name = name;
    this.tag = tag;
  }

  static fromJson(json: any): ToolServerDto {
    return new ToolServerDto(json.repo, json.name, json.tag);
  }
}

export class ToolDto {
  id: string;
  alias: string;
  host: string;
  port: number;
  status: string;
  serverId?: string;
  server?: ToolServerDto;

  constructor(
    id: string,
    alias: string,
    host: string,
    port: number,
    status: string,
    serverId?: string,
    server?: ToolServerDto
  ) {
    this.id = id;
    this.alias = alias;
    this.host = host;
    this.port = port;
    this.status = status;
    this.serverId = serverId;
    this.server = server;
  }

  static fromJson(json: any): ToolDto {
    return new ToolDto(
      json.id,
      json.alias,
      json.host,
      json.port,
      json.status,
      json.serverId,
      json.server ? ToolServerDto.fromJson(json.server) : undefined
    );
  }
}

export class ToolWithApiKeyDto extends ToolDto {
  apiKey: string;

  constructor(
    id: string,
    alias: string,
    host: string,
    port: number,
    apiKey: string,
    status: string,
    serverId?: string,
    server?: ToolServerDto
  ) {
    super(id, alias, host, port, status, serverId, server);
    this.apiKey = apiKey;
  }

  static fromJson(json: any): ToolWithApiKeyDto {
    return new ToolWithApiKeyDto(
      json.id,
      json.alias,
      json.host,
      json.port,
      json.apiKey,
      json.status,
      json.serverId,
      json.server ? ToolServerDto.fromJson(json.server) : undefined
    );
  }
}

export class ToolLifecycleEventType {
  static readonly SNAPSHOT = 'tool.snapshot';
  static readonly READY = 'tool.ready';
  static readonly DRAINING = 'tool.draining';
  static readonly UNAVAILABLE = 'tool.unavailable';
  static readonly REMOVED = 'tool.removed';
}

export class ToolLifecycleEventDto {
  type: string;
  reason: string;
  tool: ToolDto;
  occurredAt: Date;

  constructor(type: string, reason: string, tool: ToolDto, occurredAt: Date) {
    this.type = type;
    this.reason = reason;
    this.tool = tool;
    this.occurredAt = occurredAt;
  }

  static fromJson(json: any): ToolLifecycleEventDto {
    return new ToolLifecycleEventDto(
      json.type,
      json.reason,
      ToolDto.fromJson(json.tool),
      new Date(json.occurredAt)
    );
  }
}

export class ToolIdDto {
  id: string;

  constructor(id: string) {
    this.id = id;
  }

  static fromJson(json: any): ToolIdDto {
    return new ToolIdDto(json.id);
  }
}

export class StreamToolCallEvent {
  event: string;
  toolReturn?: ToolReturn;
  lifecycleEvent?: ToolLifecycleEventDto;
  message?: EventMessageDto;

  constructor(
    event: string,
    toolReturn?: ToolReturn,
    lifecycleEvent?: ToolLifecycleEventDto,
    message?: EventMessageDto
  ) {
    this.event = event;
    this.toolReturn = toolReturn;
    this.lifecycleEvent = lifecycleEvent;
    this.message = message;
  }
}
