import axios from 'axios';
import { Readable } from 'stream';
import {
  DAEMON_API_KEY_HEADER,
  DAEMON_DEFAULT_PORT,
  DAEMON_DEFAULT_PREFIX,
  DaemonClient,
} from '../../src/daemon/client';
import {
  CommandResultDto,
  DaemonVersionDto,
  ToolDto,
  ToolIdDto,
  ToolLifecycleEventDto,
  ToolLifecycleEventType,
  ToolWithApiKeyDto,
} from '../../src/daemon/dto';
import { FunctionCall, ToolReturn } from '../../src/llm/model';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('DaemonClient', () => {
  let client: DaemonClient;
  let mockAxiosInstance: jest.Mocked<any>;

  beforeEach(() => {
    mockAxiosInstance = {
      get: jest.fn(),
      post: jest.fn(),
      delete: jest.fn(),
    };
    mockedAxios.create.mockReturnValue(mockAxiosInstance);
    client = new DaemonClient();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('uses the current daemon defaults', () => {
    expect(DAEMON_DEFAULT_PORT).toBe(19627);
    expect(DAEMON_DEFAULT_PREFIX).toBe('/opentool-daemon');
    expect(mockedAxios.create).toHaveBeenCalledWith({
      baseURL: 'http://localhost:19627/opentool-daemon',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });
  });

  it('builds a base URL from host, port, and prefix', () => {
    new DaemonClient({ host: '127.0.0.1', port: 20000, prefix: '/daemon' });

    expect(mockedAxios.create).toHaveBeenLastCalledWith({
      baseURL: 'http://127.0.0.1:20000/daemon',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });
  });

  it('loads daemon version', async () => {
    mockAxiosInstance.get.mockResolvedValue({
      data: { name: 'OpenTool Daemon', version: '0.1.0' },
    });

    const result = await client.version();

    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/version');
    expect(result).toBeInstanceOf(DaemonVersionDto);
    expect(result.version).toBe('0.1.0');
  });

  it('lists tools', async () => {
    mockAxiosInstance.get.mockResolvedValue({
      data: [
        {
          id: 'tool-1',
          alias: 'alpha',
          host: '127.0.0.1',
          port: 17001,
          status: 'RUNNING',
        },
      ],
    });

    const result = await client.listTools(true);

    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/tools/list', {
      params: { all: '1' },
    });
    expect(result[0]).toBeInstanceOf(ToolDto);
    expect(result[0].id).toBe('tool-1');
  });

  it('lists tools with daemon API key', async () => {
    mockAxiosInstance.get.mockResolvedValue({
      data: [
        {
          id: 'tool-1',
          alias: 'alpha',
          host: '127.0.0.1',
          port: 17001,
          apiKey: 'tool_pk_abc',
          status: 'RUNNING',
        },
      ],
    });

    const result = await client.listToolsWithApiKeys('daemon-key', false);

    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/tools/listWithApiKeys', {
      params: { all: '0' },
      headers: {
        [DAEMON_API_KEY_HEADER]: 'daemon-key',
      },
    });
    expect(result[0]).toBeInstanceOf(ToolWithApiKeyDto);
    expect(result[0].apiKey).toBe('tool_pk_abc');
  });

  it('creates a tool from SSE command output', async () => {
    const stream = new Readable({ read() {} });
    mockAxiosInstance.post.mockResolvedValue({ data: stream });

    const promise = client.createTool('srv-1', {
      hostType: 'local',
      timeoutSeconds: 20,
      args: ['--foo bar'],
    });

    stream.push('event:data\ndata:{"command":"run","output":"ready"}\n\n');
    stream.push(null);

    const result = await promise;

    expect(mockAxiosInstance.post).toHaveBeenCalledWith(
      '/tools/create',
      { args: ['--foo bar'] },
      {
        params: { serverId: 'srv-1', hostType: 'local', timeout: '20' },
        headers: { Accept: 'text/event-stream' },
        responseType: 'stream',
      }
    );
    expect(result).toBeInstanceOf(CommandResultDto);
    expect(result.output).toBe('ready');
  });

  it('subscribes to tool lifecycle events', async () => {
    const stream = new Readable({ read() {} });
    const onEvent = jest.fn();
    mockAxiosInstance.get.mockResolvedValue({ data: stream });

    const promise = client.subscribeToolEvents('daemon-key', onEvent);

    stream.push('event:ready\ndata:{"message":"subscribed"}\n\n');
    stream.push(
      'event:tool.ready\ndata:{"type":"tool.ready","reason":"started","tool":{"id":"tool-1","alias":"alpha","host":"127.0.0.1","port":17001,"status":"RUNNING"},"occurredAt":"2026-03-07T00:01:05.000Z"}\n\n'
    );
    stream.push(null);

    await promise;

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent.mock.calls[0][0]).toBeInstanceOf(ToolLifecycleEventDto);
    expect(onEvent.mock.calls[0][0].type).toBe(ToolLifecycleEventType.READY);
  });

  it('calls and streams tool functions through the daemon', async () => {
    const functionCall = new FunctionCall('call-1', 'status', { depth: 1 });
    mockAxiosInstance.post
      .mockResolvedValueOnce({ data: { id: 'call-1', result: { ok: true } } })
      .mockResolvedValueOnce({
        data: (() => {
          const stream = new Readable({ read() {} });
          setImmediate(() => {
            stream.push('event:start\ndata:{"start":"status"}\n\n');
            stream.push('event:data\ndata:{"id":"call-1","result":{"chunk":1}}\n\n');
            stream.push(null);
          });
          return stream;
        })(),
      });

    const result = await client.callTool('tool-1', functionCall);
    const streamEvents: Array<{ event: string; toolReturn: ToolReturn }> = [];
    await client.streamCallTool('tool-1', functionCall, (event, toolReturn) => {
      streamEvents.push({ event, toolReturn });
    });

    expect(result).toBeInstanceOf(ToolReturn);
    expect(result.result).toEqual({ ok: true });
    expect(streamEvents[1].event).toBe('data');
    expect(streamEvents[1].toolReturn.result).toEqual({ chunk: 1 });
  });

  it('stops, deletes, and renames tools', async () => {
    mockAxiosInstance.post
      .mockResolvedValueOnce({ data: { id: 'tool-1' } })
      .mockResolvedValueOnce({
        data: {
          id: 'tool-1',
          alias: 'beta',
          host: '127.0.0.1',
          port: 17001,
          status: 'RUNNING',
        },
      });
    mockAxiosInstance.delete.mockResolvedValue({ data: { id: 'tool-1' } });

    const stopped = await client.stopTool('tool-1');
    const deleted = await client.deleteTool('tool-1');
    const renamed = await client.setAliasTool('tool-1', 'beta');

    expect(stopped).toBeInstanceOf(ToolIdDto);
    expect(deleted).toBeInstanceOf(ToolIdDto);
    expect(renamed.alias).toBe('beta');
  });
});
