import { Request, Response } from 'express';
import { JSONRPC_VERSION, LOAD_METADATA_NOT_FOUND, VersionDto, JsonRPCHttpRequestBody, JsonRPCHttpResponseBody, JsonRPCHttpResponseBodyError, StatusInfo, StatusType } from '../dto';
import { Tool } from '../tool/tool';
import { EventType } from '../tool/model';

export class Controller {
  private tool: Tool;
  private version: string;
  private onStop: () => Promise<void>;

  constructor(tool: Tool, version: string, onStop: () => Promise<void>) {
    this.tool = tool;
    this.version = version;
    this.onStop = onStop;
  }

  async getVersion(req: Request, res: Response): Promise<void> {
    const versionDto = new VersionDto(this.version);
    res.json(versionDto.toJson());
  }

  async call(req: Request, res: Response): Promise<void> {
    try {
      const data = req.body;
      const body = JsonRPCHttpRequestBody.fromJson(data);

      try {
        const result = await this.tool.call(body.method, body.params);
        const responseBody = new JsonRPCHttpResponseBody(result, body.id);
        res.json(responseBody.toJson());
      } catch (error) {
        const errorObj = new JsonRPCHttpResponseBodyError(500, error instanceof Error ? error.toString() : String(error));
        const responseBody = new JsonRPCHttpResponseBody({}, body.id, errorObj);
        res.json(responseBody.toJson());
      }
    } catch (error) {
      this.invalidRequest(req, res);
    }
  }

  private invalidRequest(req: Request, res: Response): void {
    res.status(400).json({
      jsonrpc: JSONRPC_VERSION, id: req.body?.id == null ? null : String(req.body.id),
      result: {}, error: { code: -32700, message: 'Invalid request body' }
    });
  }

  async streamCall(req: Request, res: Response): Promise<void> {
    let body: JsonRPCHttpRequestBody;
    try {
      body = JsonRPCHttpRequestBody.fromJson(req.body);
    } catch {
      return this.invalidRequest(req, res);
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendEvent = (event: string, data: any) => {
      res.write(`event:${event}\ndata:${JSON.stringify(data)}\n\n`);
    };

    let finished = false;
    const finish = (error?: JsonRPCHttpResponseBodyError) => {
      if (finished) return;
      finished = true;
      if (error) {
        sendEvent(EventType.ERROR, new JsonRPCHttpResponseBody({}, body.id, error).toJson());
      } else {
        sendEvent(EventType.DONE, { done: body.method });
      }
      res.end();
    };

    sendEvent(EventType.START, { start: body.method });
    try {
      await this.tool.streamCall(body.method, body.params, (event, data) => {
        if (finished) return;
        if (event === EventType.DATA) {
          sendEvent(event, new JsonRPCHttpResponseBody(data, body.id).toJson());
        } else if (event === EventType.ERROR) {
          finish(new JsonRPCHttpResponseBodyError(data.code ?? 500, data.message ?? JSON.stringify(data)));
        } else if (event === EventType.DONE) {
          finish();
        }
      });
      finish();
    } catch (error) {
      finish(new JsonRPCHttpResponseBodyError(500, String(error)));
    }
  }

  async load(req: Request, res: Response): Promise<void> {
    try {
      const openTool = await this.tool.load();
      if (openTool == null) {
        res.status(404).json({ code: LOAD_METADATA_NOT_FOUND, message: 'Tool metadata not found' });
        return;
      }
      res.json(openTool.toJson());
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  }

  async stop(req: Request, res: Response): Promise<void> {
    try {
        await this.tool.dispose();
        const statusInfo = new StatusInfo(StatusType.STOPPED);
        res.json(statusInfo.toJson());
        this.onStop();
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.toString() : String(error) });
    }
  }
}
