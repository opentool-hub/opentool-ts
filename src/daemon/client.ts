import axios, { AxiosInstance, ResponseType } from 'axios';
import { Readable } from 'stream';
import { OpenTool } from '../models/opentool';
import { FunctionCall, ToolReturn } from '../llm/model';
import { EventType } from '../tool/model';
import {
  CommandResultDto,
  DaemonVersionDto,
  EventMessageDto,
  OpenToolServerDto,
  ToolDto,
  ToolIdDto,
  ToolLifecycleEventDto,
  ToolLifecycleEventType,
  ToolWithApiKeyDto,
} from './dto';

export const DAEMON_DEFAULT_PORT = 19627;
export const DAEMON_DEFAULT_PREFIX = '/opentool-daemon';
export const DAEMON_API_KEY_HEADER = 'x-opentool-api-key';

type SseCallback = (event: string, data: any) => void;

export class DaemonClient {
  private axiosInstance: AxiosInstance;

  constructor(options?: { host?: string; port?: number; prefix?: string }) {
    const host = options?.host && options.host.length > 0 ? options.host : 'localhost';
    const port = options?.port && options.port > 0 ? options.port : DAEMON_DEFAULT_PORT;
    const prefix = options?.prefix && options.prefix.length > 0 ? options.prefix : DAEMON_DEFAULT_PREFIX;
    const baseURL = /^https?:\/\//i.test(host) ? host : `http://${host}:${port}${prefix}`;

    this.axiosInstance = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });
  }

  async version(): Promise<DaemonVersionDto> {
    const response = await this.axiosInstance.get('/version');
    return DaemonVersionDto.fromJson(response.data);
  }

  async listServers(): Promise<OpenToolServerDto[]> {
    const response = await this.axiosInstance.get('/servers/list');
    return response.data.map((item: any) => OpenToolServerDto.fromJson(item));
  }

  async listTools(all?: boolean): Promise<ToolDto[]> {
    const response = await this.axiosInstance.get('/tools/list', {
      params: all !== undefined ? { all: all ? '1' : '0' } : undefined,
    });
    return response.data.map((item: any) => ToolDto.fromJson(item));
  }

  async listToolsWithApiKeys(daemonApiKey: string, all?: boolean): Promise<ToolWithApiKeyDto[]> {
    const response = await this.axiosInstance.get('/tools/listWithApiKeys', {
      params: all !== undefined ? { all: all ? '1' : '0' } : undefined,
      headers: {
        [DAEMON_API_KEY_HEADER]: daemonApiKey,
      },
    });
    return response.data.map((item: any) => ToolWithApiKeyDto.fromJson(item));
  }

  async subscribeToolEvents(
    daemonApiKey: string,
    onEvent: (event: ToolLifecycleEventDto) => void,
    options?: { snapshot?: boolean }
  ): Promise<void> {
    const response = await this.axiosInstance.get('/tools/events', {
      params: { snapshot: options?.snapshot === false ? '0' : '1' },
      headers: {
        Accept: 'text/event-stream',
        [DAEMON_API_KEY_HEADER]: daemonApiKey,
      },
      responseType: 'stream' as ResponseType,
    });

    await this.consumeSse(response.data as Readable, (event, data) => {
      if (event === 'ready') {
        return;
      }
      if (
        event === ToolLifecycleEventType.SNAPSHOT ||
        event === ToolLifecycleEventType.READY ||
        event === ToolLifecycleEventType.DRAINING ||
        event === ToolLifecycleEventType.UNAVAILABLE ||
        event === ToolLifecycleEventType.REMOVED
      ) {
        onEvent(ToolLifecycleEventDto.fromJson(data));
      }
    });
  }

  async createTool(
    serverId: string,
    options?: { hostType?: string; timeoutSeconds?: number; args?: string[] }
  ): Promise<CommandResultDto> {
    return this.awaitCommandStream('/tools/create', {
      serverId,
      ...(options?.hostType ? { hostType: options.hostType } : {}),
      ...(options?.timeoutSeconds !== undefined && options.timeoutSeconds >= 0
        ? { timeout: String(options.timeoutSeconds) }
        : {}),
    }, options?.args && options.args.length > 0 ? { args: options.args } : undefined);
  }

  async startTool(
    toolId: string,
    onData: (result: CommandResultDto) => void,
    onDone: (message: EventMessageDto) => void,
    options?: { timeoutSeconds?: number; onError?: (error: CommandResultDto) => void }
  ): Promise<void> {
    const response = await this.axiosInstance.post(`/${this.normalizeToolPath(toolId)}/start`, undefined, {
      params: options?.timeoutSeconds !== undefined && options.timeoutSeconds >= 0
        ? { timeout: String(options.timeoutSeconds) }
        : undefined,
      headers: {
        Accept: 'text/event-stream',
      },
      responseType: 'stream' as ResponseType,
    });

    await this.consumeSse(response.data as Readable, (event, data) => {
      if (event === EventType.DATA) {
        onData(CommandResultDto.fromJson(data));
      } else if (event === EventType.DONE) {
        onDone(EventMessageDto.fromJson(data));
      } else if (event === EventType.ERROR && options?.onError) {
        options.onError(CommandResultDto.fromJson(data));
      }
    });
  }

  async stopTool(toolId: string): Promise<ToolIdDto> {
    const response = await this.axiosInstance.post(`/${this.normalizeToolPath(toolId)}/stop`);
    return ToolIdDto.fromJson(response.data);
  }

  async deleteTool(toolId: string): Promise<ToolIdDto> {
    const response = await this.axiosInstance.delete(`/${this.normalizeToolPath(toolId)}`);
    return ToolIdDto.fromJson(response.data);
  }

  async callTool(toolId: string, functionCall: FunctionCall): Promise<ToolReturn> {
    const response = await this.axiosInstance.post(
      `/${this.normalizeToolPath(toolId)}/call`,
      functionCall.toJson()
    );
    return ToolReturn.fromJson(response.data);
  }

  async streamCallTool(
    toolId: string,
    functionCall: FunctionCall,
    onEvent: (event: string, toolReturn: ToolReturn) => void
  ): Promise<void> {
    const response = await this.axiosInstance.post(
      `/${this.normalizeToolPath(toolId)}/streamCall`,
      functionCall.toJson(),
      {
        headers: {
          Accept: 'text/event-stream',
        },
        responseType: 'stream' as ResponseType,
      }
    );

    await this.consumeSse(response.data as Readable, (event, data) => {
      if (event === EventType.START) {
        onEvent(event, new ToolReturn(functionCall.id, data));
        return;
      }

      if (event === EventType.DATA || event === EventType.ERROR) {
        onEvent(event, ToolReturn.fromJson(data));
        return;
      }

      if (event === EventType.DONE) {
        onEvent(event, new ToolReturn(functionCall.id, { [EventType.DONE]: functionCall.name }));
      }
    });
  }

  async loadTool(toolId: string): Promise<OpenTool | null> {
    try {
      const response = await this.axiosInstance.get(`/${this.normalizeToolPath(toolId)}/load`);
      return OpenTool.fromJson(response.data);
    } catch (error) {
      return null;
    }
  }

  async setAliasTool(toolId: string, alias: string): Promise<ToolDto> {
    const response = await this.axiosInstance.post(`/${this.normalizeToolPath(toolId)}/alias`, undefined, {
      params: { alias },
    });
    return ToolDto.fromJson(response.data);
  }

  private normalizeToolPath(toolId: string): string {
    return `tools/${toolId}`;
  }

  private async awaitCommandStream(
    path: string,
    params: Record<string, string>,
    body?: any
  ): Promise<CommandResultDto> {
    const response = await this.axiosInstance.post(path, body, {
      params,
      headers: {
        Accept: 'text/event-stream',
      },
      responseType: 'stream' as ResponseType,
    });

    return new Promise<CommandResultDto>((resolve, reject) => {
      let settled = false;

      this.consumeSse(response.data as Readable, (event, data) => {
        if (settled) {
          return;
        }

        if (event === EventType.DATA) {
          settled = true;
          resolve(CommandResultDto.fromJson(data));
          return;
        }

        if (event === EventType.ERROR) {
          settled = true;
          reject(CommandResultDto.fromJson(data));
        }
      }).catch((error) => {
        if (!settled) {
          reject(error);
        }
      });
    });
  }

  private async consumeSse(stream: Readable, onEvent: SseCallback): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      stream.on('data', (chunk: Buffer) => {
        const sseString = chunk.toString();
        const eventRegex = /event:([^\n]+)\ndata:(.*?)\n\n/gs;
        let match: RegExpExecArray | null;

        while ((match = eventRegex.exec(sseString)) !== null) {
          onEvent(match[1].trim(), JSON.parse(match[2]));
        }
      });

      stream.on('end', () => resolve());
      stream.on('error', (error) => reject(error));
    });
  }
}
