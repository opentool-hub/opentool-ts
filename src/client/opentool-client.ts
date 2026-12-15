import axios, { AxiosInstance } from 'axios';
import { LOAD_METADATA_NOT_FOUND, VersionDto, JsonRPCHttpRequestBody, JsonRPCHttpResponseBody, DEFAULT_PORT, DEFAULT_PREFIX, StatusInfo } from '../dto';
import { FunctionCall, ToolReturn } from '../llm/model';
import { OpenTool } from '../models/opentool';
import {
  OpenToolServerUnauthorizedException,
  OpenToolServerNoAccessException,
  OpenToolServerCallException,
  CallStoppedException
} from './exception';
import { EventType } from '../tool/model';
import { Readable } from 'stream';
import { SchemaReferenceResolver } from '../models/schema';

export abstract class Client {
  abstract version(): Promise<VersionDto>;
  abstract call(functionCall: FunctionCall): Promise<ToolReturn>;
  abstract streamCall(functionCall: FunctionCall, onToolReturn: (event: string, toolReturn: ToolReturn) => void): Promise<void>;
  abstract stopStreamCall(): void;
  abstract stop(): Promise<StatusInfo | null>;
  async load(): Promise<OpenTool | null> {
    return null;
  }
}

export class OpenToolClient extends Client {
  private isSSL: boolean = false;
  private host: string = "localhost";
  private port: number = DEFAULT_PORT;
  private prefix: string = DEFAULT_PREFIX;
  private apiKey?: string;
  private readonly resolver?: SchemaReferenceResolver;
  private axiosInstance: AxiosInstance;
  private streamCallAbortController: AbortController | null = null;

  constructor(options?: { isSSL?: boolean; host?: string; port?: number; apiKey?: string; schemaReferenceResolver?: SchemaReferenceResolver }) {
    super();
    
    if (options?.isSSL !== undefined) this.isSSL = options.isSSL;
    if (options?.host && options.host.length > 0) this.host = options.host;
    if (options?.port && options.port > 0) this.port = options.port;
    this.apiKey = options?.apiKey;
    this.resolver = options?.schemaReferenceResolver;

    const protocol = this.isSSL ? 'https' : 'http';
    const baseURL = /^https?:\/\//i.test(this.host)
      ? this.host
      : `${protocol}://${this.host}:${this.port}${this.prefix}`;

    const axiosConfig: any = { baseURL };
    if (this.apiKey && this.apiKey.length > 0) {
      axiosConfig.headers = { "Authorization": `Bearer ${this.apiKey}` };
    }

    this.axiosInstance = axios.create(axiosConfig);
  }

  async version(): Promise<VersionDto> {
    try {
      const response = await this.axiosInstance.get('/version');
      return VersionDto.fromJson(response.data);
    } catch (error) {
      this.requestError(error);
    }
  }

  async call(functionCall: FunctionCall): Promise<ToolReturn> {
    const result = await this._callJsonRpcHttp(functionCall.id, functionCall.name, functionCall.arguments);
    return new ToolReturn(functionCall.id, result);
  }

  private async _callJsonRpcHttp(id: string, method: string, params: { [key: string]: any }): Promise<{ [key: string]: any }> {
    const requestBody = new JsonRPCHttpRequestBody(method, id, params);

    try {
      const response = await this.axiosInstance.post('/call', requestBody.toJson());

      return this.readResult(response.data, id);
    } catch (error) {
      if (error instanceof OpenToolServerCallException) {
        throw error;
      }
      this.requestError(error);
    }
  }

  private readResult(data: unknown, id: string): Record<string, any> {
    if (data == null || typeof data !== 'object' || !('id' in data) || data.id !== id ||
        !('jsonrpc' in data) || typeof data.jsonrpc !== 'string') {
      throw new OpenToolServerCallException('Invalid JSON-RPC response or unexpected request ID');
    }
    const body = JsonRPCHttpResponseBody.fromJson(data);
    if (body.error) throw new OpenToolServerCallException(body.error.message);
    if (body.result == null || typeof body.result !== 'object' || Array.isArray(body.result)) {
      throw new OpenToolServerCallException('Expected an object result');
    }
    return body.result;
  }

  private requestError(error: unknown): never {
    if (axios.isAxiosError(error) && error.response) {
      const { status, data } = error.response;
      // Axios also returns a Readable for HTTP errors on streaming requests.
      if (data instanceof Readable) data.destroy();
      if (status === 401) throw new OpenToolServerUnauthorizedException();
      const detail = data instanceof Readable ? '' : ' ' + JSON.stringify(data);
      throw new OpenToolServerCallException('HTTP ' + status + detail);
    }
    throw new OpenToolServerNoAccessException();
  }

  async streamCall(functionCall: FunctionCall, onToolReturn: (event: string, toolReturn: ToolReturn) => void): Promise<void> {
    const controller = new AbortController();
    this.streamCallAbortController = controller;
    const { name, id, arguments: args } = functionCall;
    try {
      const request = new JsonRPCHttpRequestBody(name, id, args);
      const response = await this.axiosInstance.post('/streamCall', request.toJson(), {
        headers: { Accept: 'text/event-stream' }, responseType: 'stream', signal: controller.signal
      });
      const stream: Readable = response.data;
      let buffer = '';
      streamLoop: for await (const chunk of stream.setEncoding('utf8')) {
        buffer += chunk;
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop()!;
        for (const frame of frames) {
          const lines = frame.split(/\r?\n/);
          const event = lines.find(line => line.startsWith('event:'))?.slice(6).trim().toLowerCase();
          if (event === EventType.DONE) break streamLoop;
          if (event !== EventType.START && event !== EventType.DATA && event !== EventType.ERROR) continue;
          const data = JSON.parse(lines.filter(line => line.startsWith('data:')).map(line => line.slice(5)).join('\n'));
          if (event === EventType.ERROR) {
            throw new OpenToolServerCallException(data.error?.message ?? data.message ?? 'Stream failed');
          }
          onToolReturn(event, new ToolReturn(id, event === EventType.START ? data : this.readResult(data, id)));
        }
      }
      onToolReturn(EventType.DONE, new ToolReturn(id, { done: name }));
    } catch (error) {
      if (controller.signal.aborted) throw new CallStoppedException();
      if (axios.isAxiosError(error)) this.requestError(error);
      throw error;
    } finally {
      if (this.streamCallAbortController === controller) this.streamCallAbortController = null;
    }
  }

  stopStreamCall(): void {
    this.streamCallAbortController?.abort();
  }

  async load(): Promise<OpenTool | null> {
    let response;
    try {
      response = await this.axiosInstance.get('/load');
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404 &&
          error.response.data?.code === LOAD_METADATA_NOT_FOUND) return null;
      this.requestError(error);
    }
    if (response.status !== 200) throw new OpenToolServerCallException('HTTP ' + response.status);
    return OpenTool.fromJson(response.data, this.resolver);
  }

  async stop(): Promise<StatusInfo | null> {
    try {
        const response = await this.axiosInstance.post('/stop');
        if (response.status !== 200) {
            return null;
        }
        return StatusInfo.fromJson(response.data);
    } catch (error) {
        return null;
    }
  }
}
