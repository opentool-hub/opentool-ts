import express, { Express, ErrorRequestHandler } from 'express';
import { Server as HttpServer } from 'http';
import { Tool } from '../tool/tool';
import { Controller } from './controller';
import { opentoolRoutes } from './route';
import { checkAuthorization } from './middleware';
import {
  CLI_ARGUMENT_APIKEYS,
  CLI_ARGUMENT_HOST,
  CLI_ARGUMENT_PORT,
  CLI_ARGUMENT_TAG,
  DEFAULT_PREFIX,
  JSONRPC_VERSION,
  DEFAULT_TOOL_HOST,
  DEFAULT_TOOL_PORT,
  DEFAULT_TOOL_TAG
} from '../dto';
import { CliArguments } from './cli-arguments';
import { CliTool } from './cli-tool';

export abstract class Server {
  protected tool: Tool;
  protected version: string;

  constructor(tool: Tool, version: string) {
    this.tool = tool;
    this.version = version;
  }

  abstract start(): Promise<void>;
  abstract stop(): Promise<void>;
}

export class OpenToolServer extends Server {
  private ip: string = DEFAULT_TOOL_HOST;
  private port: number = DEFAULT_TOOL_PORT;
  private prefix: string = DEFAULT_PREFIX;
  private apiKeys: string[] = [];
  private server?: HttpServer;
  private app: Express;
  private controller: Controller;
  private cliArguments?: CliArguments;

  constructor(
    tool: Tool,
    version?: string,
    options?: { ip?: string; port?: number; apiKeys?: string[]; cliArguments?: CliArguments }
  ) {
    super(tool, version ?? DEFAULT_TOOL_TAG);

    if (options?.ip && options.ip.length > 0) this.ip = options.ip;
    if (options?.port && options.port > 0) this.port = options.port;
    if (options?.apiKeys && options.apiKeys.length > 0) this.apiKeys = options.apiKeys;
    this.cliArguments = options?.cliArguments;

    this.app = express();
    this.controller = new Controller(this.tool, this.version, this.stop.bind(this));
  }

  private setupMiddleware(): void {
    if (this.apiKeys.length > 0) {
      this.app.use(this.prefix, checkAuthorization(this.apiKeys));
    }
    this.app.use([this.prefix + '/call', this.prefix + '/streamCall'], (req, res, next) => {
      if (req.method === 'POST' && !req.is('application/json')) {
        res.status(400).json({ error: 'Content-Type must be application/json' });
        return;
      }
      next();
    });
    this.app.use(express.json());
    const onParseError: ErrorRequestHandler = (error, req, res, next) => {
      if (error.type !== 'entity.parse.failed') return next(error);
      res.status(400).json({ jsonrpc: JSONRPC_VERSION, id: null, result: {},
        error: { code: -32700, message: 'Invalid JSON payload' } });
    };
    this.app.use(onParseError);
  }

  private setupRoutes(): void {
    const routes = opentoolRoutes(this.controller);
    this.app.use(this.prefix, routes);
  }

  private async initCli(): Promise<void> {
    if (!(this.tool instanceof CliTool) || this.cliArguments == null) {
      await this.tool.init(undefined);
      return;
    }

    const cliArgs = this.cliArguments.parse();
    const nextArgs = await this.tool.initArgs(cliArgs);
    const resolvedArgs = nextArgs ?? cliArgs;

    const toolTag = resolvedArgs[CLI_ARGUMENT_TAG];
    const toolHost = resolvedArgs[CLI_ARGUMENT_HOST];
    const toolPort = resolvedArgs[CLI_ARGUMENT_PORT];
    const toolApiKeys = resolvedArgs[CLI_ARGUMENT_APIKEYS];

    this.version = typeof toolTag === 'string' && toolTag.length > 0 ? toolTag : this.version;
    this.ip = typeof toolHost === 'string' && toolHost.length > 0 ? toolHost : this.ip;

    const parsedPort = typeof toolPort === 'string' ? Number.parseInt(toolPort, 10) : undefined;
    this.port = parsedPort && parsedPort > 0 ? parsedPort : this.port;
    this.apiKeys = Array.isArray(toolApiKeys) && toolApiKeys.length > 0 ? toolApiKeys : this.apiKeys;

    await this.tool.init(resolvedArgs);
  }

  async start(): Promise<void> {
    await this.initCli();
    this.app = express();
    this.controller = new Controller(this.tool, this.version || DEFAULT_TOOL_TAG, this.stop.bind(this));
    this.setupMiddleware();
    this.setupRoutes();

    return new Promise(async (resolve, reject) => {
      this.server = this.app.listen(this.port, this.ip, async () => {
        console.log(`Start Server: http://${this.ip}:${this.port}${this.prefix}`);
        resolve();
      });

      this.server.on('error', (error) => {
        reject(error);
      });
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.server) {
        console.log("Shutting down server...");
        this.server.close((error) => {
          if (error) {
            console.error("Error shutting down server:", error);
            reject(error);
          } else {
            console.log("Server stopped.");
            this.server = undefined;
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }
}
