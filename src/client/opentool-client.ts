import axios, { AxiosInstance, ResponseType } from 'axios';
import { VersionDto, JsonRPCHttpRequestBody, JsonRPCHttpResponseBody, DEFAULT_PORT, DEFAULT_PREFIX, StatusInfo } from '../dto';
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
  private axiosInstance: AxiosInstance;
  private streamCallAbortController: AbortController | null = null;

  constructor(options?: { isSSL?: boolean; host?: string; port?: number; apiKey?: string }) {
    super();
    
    if (options?.isSSL !== undefined) this.isSSL = options.isSSL;
    if (options?.host && options.host.length > 0) this.host = options.host;
    if (options?.port && options.port > 0) this.port = options.port;
    this.apiKey = options?.apiKey;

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
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
          throw new OpenToolServerUnauthorizedException();
        }
      }
      throw new OpenToolServerNoAccessException();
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

      const responseBody = JsonRPCHttpResponseBody.fromJson(response.data);
      
      if (responseBody.error != null) {
        throw new OpenToolServerCallException(responseBody.error.message);
      }

      return responseBody.result;

    } catch (error) {
      if (error instanceof OpenToolServerCallException) {
        throw error;
      }
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
          throw new OpenToolServerUnauthorizedException();
        }
      }
      throw new OpenToolServerNoAccessException();
    }
  }

  async streamCall(functionCall: FunctionCall, onToolReturn: (event: string, toolReturn: ToolReturn) => void): Promise<void> {
    this.streamCallAbortController = new AbortController();
    const signal = this.streamCallAbortController.signal;

    return new Promise(async (resolve, reject) => {
      try {
        const requestBody = new JsonRPCHttpRequestBody(functionCall.name, functionCall.id, functionCall.arguments);
        const response = await this.axiosInstance.post('/streamCall', requestBody.toJson(), {
            responseType: 'stream' as ResponseType,
            signal: signal,
        });

        const stream = response.data as Readable;

        stream.on('data', (chunk: Buffer) => {
            const sseString = chunk.toString();
            const eventRegex = /event:(.*?)\ndata:(.*?)\n\n/g;
            let match;
            while ((match = eventRegex.exec(sseString)) !== null) {
                const event = match[1].trim().toLowerCase();
                const data = JSON.parse(match[2]);

                if(event === EventType.START) {
                    onToolReturn(event, new ToolReturn(functionCall.id, data));
                } else if(event === EventType.DATA || event === EventType.ERROR) {
                    const responseBody = JsonRPCHttpResponseBody.fromJson(data);
                    if (responseBody.error != null) {
                        stream.emit('error', new OpenToolServerCallException(responseBody.error.message));
                        return;
                    }
                    onToolReturn(event, new ToolReturn(functionCall.id, responseBody.result));
                }
            }
        });

        stream.on('end', () => {
            onToolReturn(EventType.DONE, new ToolReturn(functionCall.id, {[EventType.DONE]: functionCall.name}));
            resolve();
        });

        stream.on('error', (err) => {
            reject(err);
        });
      } catch (error) {
        if (axios.isAxiosError(error) && error.name === 'CanceledError') {
          reject(new CallStoppedException());
        } else {
          reject(error);
        }
      } finally {
        this.streamCallAbortController = null;
      }
    });
  }

  stopStreamCall(): void {
    if (this.streamCallAbortController) {
      this.streamCallAbortController.abort();
    }
  }

  async load(): Promise<OpenTool | null> {
    try {
      const response = await this.axiosInstance.get('/load');
      if (response.status !== 200) {
        return null;
      }
      return OpenTool.fromJson(response.data);
    } catch (error) {
      return null;
    }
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
