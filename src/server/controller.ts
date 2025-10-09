import { Request, Response } from 'express';
import { VersionDto, JsonRPCHttpRequestBody, JsonRPCHttpResponseBody, JsonRPCHttpResponseBodyError, StatusInfo, StatusType } from '../dto';
import { Tool } from '../tool/tool';
import { JsonParserException } from '../tool/exception';
import { EventType } from '../tool/model';

export class Controller {
  private tool: Tool;
  private version: string;
  private onStop: () => Promise<void>;
  private serverId?: string;

  constructor(tool: Tool, version: string, onStop: () => Promise<void>) {
    this.tool = tool;
    this.version = version;
    this.onStop = onStop;
  }

  setServerId(serverId: string) {
    this.serverId = serverId;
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
      const errorObj = new JsonRPCHttpResponseBodyError(400, 'Invalid request body');
      const responseBody = new JsonRPCHttpResponseBody({}, '', errorObj);
      res.status(400).json(responseBody.toJson());
    }
  }

  async streamCall(req: Request, res: Response): Promise<void> {
    const data = req.body;
    const body = JsonRPCHttpRequestBody.fromJson(data);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendEvent = (event: string, data: any) => {
      res.write(`event:${event}\ndata:${JSON.stringify(data)}\n\n`);
    };

    try {
        sendEvent(EventType.START, {[EventType.START]: body.method});

        await this.tool.streamCall(body.method, body.params, (event: string, data: any) => {
            if (event === EventType.DATA) {
                const responseBody = new JsonRPCHttpResponseBody(data, body.id);
                sendEvent(event, responseBody.toJson());
            } else if (event === EventType.ERROR) {
                const errorObj = new JsonRPCHttpResponseBodyError(data.code || 500, data.message || JSON.stringify(data));
                const responseBody = new JsonRPCHttpResponseBody({}, body.id, errorObj);
                sendEvent(event, responseBody.toJson());
                res.end();
            } else if (event === EventType.DONE) {
                res.end();
            }
        });
    } catch (error) {
        const errorObj = new JsonRPCHttpResponseBodyError(500, error instanceof Error ? error.toString() : String(error));
        const responseBody = new JsonRPCHttpResponseBody({}, body.id, errorObj);
        sendEvent(EventType.ERROR, responseBody.toJson());
        res.end();
    }
  }

  async load(req: Request, res: Response): Promise<void> {
    try {
      const openTool = await this.tool.load();
      if (openTool == null) {
        res.json(new JsonParserException().toJson());
        return;
      }
      res.json(openTool.toJson());
    } catch (error) {
      res.status(500).send(error instanceof Error ? error.toString() : String(error));
    }
  }

  async stop(req: Request, res: Response): Promise<void> {
    try {
        await this.tool.dispose();
        const statusInfo = new StatusInfo(StatusType.STOPPED, this.serverId ?? "NULL");
        res.json(statusInfo.toJson());
        this.onStop();
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.toString() : String(error) });
    }
  }
}
