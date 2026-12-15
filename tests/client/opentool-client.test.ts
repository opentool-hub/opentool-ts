import axios from 'axios';
import { OpenToolClient, Client } from '../../src/client/opentool-client';
import {
  OpenToolServerUnauthorizedException,
  OpenToolServerNoAccessException, 
  OpenToolServerCallException,
  CallStoppedException
} from '../../src/client/exception';
import { FunctionCall, ToolReturn } from '../../src/llm/model';
import { VersionDto, DEFAULT_PORT, JSONRPC_VERSION } from '../../src/dto';
import { mockAxiosResponse, mockAxiosError } from '../helpers/test-utils';
import { Readable } from 'stream';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('Client', () => {
  it('should be an abstract class', () => {
    // Client is abstract and should not be instantiated directly
    // TypeScript will prevent instantiation at compile time
    expect(Client).toBeDefined();
    expect(typeof Client).toBe('function');
  });
});

describe('OpenToolClient', () => {
  let client: OpenToolClient;
  let mockAxiosInstance: jest.Mocked<any>;

  beforeEach(() => {
    mockAxiosInstance = {
      get: jest.fn(),
      post: jest.fn(),
    };
    mockedAxios.create.mockReturnValue(mockAxiosInstance);
    mockedAxios.isAxiosError.mockImplementation((error: any) => {
      return error && error.isAxiosError === true;
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create client with default options', () => {
      client = new OpenToolClient();

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: `http://localhost:${DEFAULT_PORT}/opentool`
      });
    });

    it('should create client with SSL enabled', () => {
      client = new OpenToolClient({ isSSL: true });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: `https://localhost:${DEFAULT_PORT}/opentool`
      });
    });

    it('should create client with custom host and port', () => {
      client = new OpenToolClient({ 
        host: 'api.example.com', 
        port: 8080 
      });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: 'http://api.example.com:8080/opentool'
      });
    });

    it('should create client with API key', () => {
      const apiKey = 'test-api-key-123';
      client = new OpenToolClient({ apiKey });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: `http://localhost:${DEFAULT_PORT}/opentool`,
        headers: {
          'Authorization': 'Bearer test-api-key-123'
        }
      });
    });

    it('should create client with all options', () => {
      client = new OpenToolClient({
        isSSL: true,
        host: 'secure.example.com',
        port: 443,
        apiKey: 'secure-key-456'
      });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: 'https://secure.example.com:443/opentool',
        headers: {
          'Authorization': 'Bearer secure-key-456'
        }
      });
    });

    it('should ignore empty host option', () => {
      client = new OpenToolClient({ host: '' });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: `http://localhost:${DEFAULT_PORT}/opentool`
      });
    });

    it('should ignore zero or negative port', () => {
      client = new OpenToolClient({ port: 0 });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: `http://localhost:${DEFAULT_PORT}/opentool`
      });

      jest.clearAllMocks();

      client = new OpenToolClient({ port: -1 });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: `http://localhost:${DEFAULT_PORT}/opentool`
      });
    });

    it('should ignore empty API key', () => {
      client = new OpenToolClient({ apiKey: '' });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: `http://localhost:${DEFAULT_PORT}/opentool`
      });
    });

    it('should use custom host as full baseURL when provided', () => {
      client = new OpenToolClient({ 
        host: 'https://custom.api.com/custom/path' 
      });

      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: 'https://custom.api.com/custom/path'
      });
    });
  });

  describe('version', () => {
    beforeEach(() => {
      client = new OpenToolClient();
    });

    it('should return version successfully', async () => {
      const mockVersionData = { version: '1.0.0' };
      mockAxiosInstance.get.mockResolvedValue(mockAxiosResponse(mockVersionData));

      const result = await client.version();

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/version');
      expect(result).toBeInstanceOf(VersionDto);
      expect(result.version).toBe('1.0.0');
    });

    it('should throw OpenToolServerUnauthorizedException on 401 error', async () => {
      mockAxiosInstance.get.mockRejectedValue(mockAxiosError(401, 'Unauthorized'));

      await expect(client.version()).rejects.toThrow(OpenToolServerUnauthorizedException);
    });

    it('should throw OpenToolServerCallException on HTTP errors', async () => {
      mockAxiosInstance.get.mockRejectedValue(mockAxiosError(500, 'Server Error'));

      await expect(client.version()).rejects.toThrow(OpenToolServerCallException);
    });

    it('should throw OpenToolServerNoAccessException on non-axios errors', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Network error'));

      await expect(client.version()).rejects.toThrow(OpenToolServerNoAccessException);
    });

    it('should handle different version formats', async () => {
      const versions = ['2.1.0', '1.0.0-beta', '3.0.0-rc.1', ''];
      
      for (const version of versions) {
        const mockVersionData = { version };
        mockAxiosInstance.get.mockResolvedValue(mockAxiosResponse(mockVersionData));

        const result = await client.version();
        expect(result.version).toBe(version);
      }
    });
  });

  describe('call', () => {
    beforeEach(() => {
      client = new OpenToolClient();
    });

    it('should make successful function call', async () => {
      const functionCall = new FunctionCall('call-123', 'test_function', { input: 'test' });
      const mockResponse = {
        jsonrpc: JSONRPC_VERSION,
        result: { output: 'success' },
        id: 'call-123'
      };

      mockAxiosInstance.post.mockResolvedValue(mockAxiosResponse(mockResponse));

      const result = await client.call(functionCall);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/call', {
        jsonrpc: JSONRPC_VERSION,
        method: 'test_function',
        params: { input: 'test' },
        id: 'call-123'
      });

      expect(result).toBeInstanceOf(ToolReturn);
      expect(result.id).toBe('call-123');
      expect(result.result).toEqual({ output: 'success' });
    });

    it('should handle function call without parameters', async () => {
      const functionCall = new FunctionCall('call-456', 'no_params_function', {});
      const mockResponse = {
        jsonrpc: JSONRPC_VERSION,
        result: { count: 42 },
        id: 'call-456'
      };

      mockAxiosInstance.post.mockResolvedValue(mockAxiosResponse(mockResponse));

      const result = await client.call(functionCall);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/call', {
        jsonrpc: JSONRPC_VERSION,
        method: 'no_params_function',
        params: {},
        id: 'call-456'
      });

      expect(result.result).toEqual({ count: 42 });
    });

    it('should handle function call with complex parameters', async () => {
      const complexParams = {
        user: {
          name: 'John Doe',
          age: 30,
          preferences: ['option1', 'option2']
        },
        options: {
          sort: true,
          limit: 10
        },
        metadata: null
      };

      const functionCall = new FunctionCall('call-complex', 'process_data', complexParams);
      const mockResponse = {
        jsonrpc: JSONRPC_VERSION,
        result: { processed: true, items: [1, 2, 3] },
        id: 'call-complex'
      };

      mockAxiosInstance.post.mockResolvedValue(mockAxiosResponse(mockResponse));

      const result = await client.call(functionCall);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/call', {
        jsonrpc: JSONRPC_VERSION,
        method: 'process_data',
        params: complexParams,
        id: 'call-complex'
      });

      expect(result.result.processed).toBe(true);
      expect(result.result.items).toEqual([1, 2, 3]);
    });

    it('should throw OpenToolServerCallException on server error response', async () => {
      const functionCall = new FunctionCall('call-error', 'failing_function', {});
      const mockResponse = {
        jsonrpc: JSONRPC_VERSION,
        result: {},
        error: {
          code: -32602,
          message: 'Invalid params'
        },
        id: 'call-error'
      };

      mockAxiosInstance.post.mockResolvedValue(mockAxiosResponse(mockResponse));

      await expect(client.call(functionCall)).rejects.toThrow(OpenToolServerCallException);
      await expect(client.call(functionCall)).rejects.toThrow('Invalid params');
    });

    it('should throw OpenToolServerUnauthorizedException on 401 error', async () => {
      const functionCall = new FunctionCall('call-unauth', 'protected_function', {});
      
      mockAxiosInstance.post.mockRejectedValue(mockAxiosError(401, 'Unauthorized'));

      await expect(client.call(functionCall)).rejects.toThrow(OpenToolServerUnauthorizedException);
    });

    it('should throw OpenToolServerCallException on HTTP errors', async () => {
      const functionCall = new FunctionCall('call-failed', 'unreachable_function', {});
      
      mockAxiosInstance.post.mockRejectedValue(mockAxiosError(500, 'Server Error'));

      await expect(client.call(functionCall)).rejects.toThrow(OpenToolServerCallException);
    });

    it('should preserve existing OpenToolServerCallException', async () => {
      const functionCall = new FunctionCall('call-existing-error', 'test_function', {});
      const existingError = new OpenToolServerCallException('Custom error message');
      
      mockAxiosInstance.post.mockRejectedValue(existingError);

      await expect(client.call(functionCall)).rejects.toThrow(OpenToolServerCallException);
      await expect(client.call(functionCall)).rejects.toThrow('Custom error message');
    });

    it('rejects non-object results like the Dart client', async () => {
      const testCases = [
        { result: 'string result', id: 'string-test' },
        { result: 42, id: 'number-test' },
        { result: true, id: 'boolean-test' },
        { result: [1, 2, 3], id: 'array-test' },
        { result: null, id: 'null-test' }
      ];

      for (const testCase of testCases) {
        const functionCall = new FunctionCall(testCase.id, 'various_returns', {});
        const mockResponse = {
          jsonrpc: JSONRPC_VERSION,
          result: testCase.result,
          id: testCase.id
        };

        mockAxiosInstance.post.mockResolvedValue(mockAxiosResponse(mockResponse));

        await expect(client.call(functionCall)).rejects.toThrow('Expected an object result');
      }
    });

    it('rejects a response that belongs to another call', async () => {
      mockAxiosInstance.post.mockResolvedValue(mockAxiosResponse({
        jsonrpc: JSONRPC_VERSION, result: {}, id: 'other'
      }));
      await expect(client.call(new FunctionCall('request', 'count', {}))).rejects.toThrow('unexpected request ID');
    });
  });

  describe('load', () => {
    beforeEach(() => {
      client = new OpenToolClient();
    });

    it('should load OpenTool successfully', async () => {
      const mockOpenToolData = {
        opentool: '1.0.0',
        info: {
          title: 'Test Tool',
          version: '1.0.0'
        },
        functions: [
          {
            name: 'test_function',
            description: 'A test function',
            parameters: []
          }
        ]
      };

      mockAxiosInstance.get.mockResolvedValue(mockAxiosResponse(mockOpenToolData, 200));

      const result = await client.load();

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/load');
      expect(result).not.toBeNull();
      expect(result?.opentool).toBe('1.0.0');
      expect(result?.info.title).toBe('Test Tool');
      expect(result?.functions).toHaveLength(1);
    });

    it('returns null only for an explicit HTTP 404 TOOL_NOT_FOUND', async () => {
      const missing = mockAxiosError(404);
      missing.response.data = { code: 'TOOL_NOT_FOUND' };
      mockAxiosInstance.get.mockRejectedValueOnce(missing).mockRejectedValueOnce(mockAxiosError(404));
      expect(await client.load()).toBeNull();
      await expect(client.load()).rejects.toThrow(OpenToolServerCallException);
    });

    it('propagates network failures', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Network error'));
      await expect(client.load()).rejects.toThrow(OpenToolServerNoAccessException);
    });

    it('propagates server errors', async () => {
      mockAxiosInstance.get.mockRejectedValue(mockAxiosError(500, 'Server Error'));
      await expect(client.load()).rejects.toThrow('HTTP 500');
    });

    it('should load complex OpenTool with schemas', async () => {
      const mockComplexData = {
        opentool: '2.0.0',
        info: {
          title: 'Complex Tool',
          version: '2.0.0',
          description: 'A complex tool',
          host: 'localhost',
          port: 8080
        },
        functions: [
          {
            name: 'create_user',
            description: 'Create a user',
            parameters: [
              {
                name: 'user_data',
                schema: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    email: { type: 'string' }
                  }
                },
                required: true
              }
            ],
            return: {
              name: 'user_id',
              schema: { type: 'integer' }
            }
          }
        ],
        schemas: {
          'User': {
            type: 'object',
            properties: {
              id: { type: 'integer' },
              name: { type: 'string' }
            }
          }
        }
      };

      mockAxiosInstance.get.mockResolvedValue(mockAxiosResponse(mockComplexData, 200));

      const result = await client.load();

      expect(result).not.toBeNull();
      expect(result?.opentool).toBe('2.0.0');
      expect(result?.functions[0].parameters[0].schema.type).toBe('object');
      expect(result?.functions[0].return_).toBeDefined();
      expect(result?.schemas).toBeDefined();
      expect(result?.schemas!['User'].type).toBe('object');
    });

    it('should handle empty OpenTool response', async () => {
      const mockEmptyData = {
        opentool: '1.0.0',
        info: {
          title: 'Empty Tool',
          version: '1.0.0'
        },
        functions: []
      };

      mockAxiosInstance.get.mockResolvedValue(mockAxiosResponse(mockEmptyData, 200));

      const result = await client.load();

      expect(result).not.toBeNull();
      expect(result?.functions).toEqual([]);
    });

    it('should handle malformed OpenTool data gracefully', async () => {
      const mockMalformedData = {
        // Missing required fields
        opentool: '1.0.0'
      };

      mockAxiosInstance.get.mockResolvedValue(mockAxiosResponse(mockMalformedData, 200));

      await expect(client.load()).rejects.toThrow();
    });
  });

  describe('integration scenarios', () => {
    beforeEach(() => {
      client = new OpenToolClient({ 
        apiKey: 'integration-test-key',
        host: 'test.example.com',
        port: 8080
      });
    });

    it('should handle complete workflow: version -> load -> call', async () => {
      // Mock version response
      mockAxiosInstance.get.mockImplementation((url: string) => {
        if (url === '/version') {
          return Promise.resolve(mockAxiosResponse({ version: '1.5.0' }));
        } else if (url === '/load') {
          return Promise.resolve(mockAxiosResponse({
            opentool: '1.5.0',
            info: { title: 'Integration Test Tool', version: '1.5.0' },
            functions: [{ name: 'echo', description: 'Echo function', parameters: [] }]
          }));
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      // Mock call response
      mockAxiosInstance.post.mockResolvedValue(mockAxiosResponse({
        jsonrpc: JSONRPC_VERSION,
        result: { echo: 'Hello World' },
        id: 'integration-test'
      }));

      // Execute workflow
      const version = await client.version();
      expect(version.version).toBe('1.5.0');

      const openTool = await client.load();
      expect(openTool?.info.title).toBe('Integration Test Tool');

      const functionCall = new FunctionCall('integration-test', 'echo', { message: 'Hello World' });
      const result = await client.call(functionCall);
      expect(result.result.echo).toBe('Hello World');
    });

        it('should handle authentication workflow', async () => {

          // Test that API key is included in all requests

          mockAxiosInstance.get.mockResolvedValueOnce(mockAxiosResponse({ version: '1.0.0' }))
            .mockResolvedValueOnce(mockAxiosResponse({ opentool: '2.0.0', info: { title: 'T', version: '1' }, functions: [] }));

          mockAxiosInstance.post.mockResolvedValue(mockAxiosResponse({
            jsonrpc: JSONRPC_VERSION,

            result: { authenticated: true },

            id: 'auth-test'

          }));

    

          await client.version();

          await client.load();

          await client.call(new FunctionCall('auth-test', 'protected_function', {}));

    

          // Verify axios instance was created with auth headers

          expect(mockedAxios.create).toHaveBeenCalledWith({

            baseURL: 'http://test.example.com:8080/opentool',

            headers: {

              'Authorization': 'Bearer integration-test-key'

            }

          });

        });

      });

    

      describe('streamCall', () => {
    beforeEach(() => {
      client = new OpenToolClient();
    });

    it('should handle streaming events correctly', (done) => {
      const functionCall = new FunctionCall('stream-123', 'stream_function', { input: 'stream_data' });
      const onToolReturn = jest.fn((event, toolReturn) => {
        if (event === 'done') {
          expect(onToolReturn).toHaveBeenCalledWith('start', expect.any(ToolReturn));
          expect(onToolReturn).toHaveBeenCalledWith('data', expect.any(ToolReturn));
          expect(onToolReturn.mock.calls[0][1].result).toEqual({ status: 'started' });
          expect(onToolReturn.mock.calls[1][1].result).toEqual({ chunk: 1 });
          done();
        }
      });

      const mockStream = new Readable({ read() {} });
      mockAxiosInstance.post.mockResolvedValue({ data: mockStream });

      client.streamCall(functionCall, onToolReturn);

      process.nextTick(() => {
        mockStream.push('event:start\ndata:{"status":"started"}\n\n');
        mockStream.push(`event:data\ndata:{"jsonrpc":"${JSONRPC_VERSION}","result":{"chunk":1},"id":"stream-123"}\n\n`);
        mockStream.push(null);
      });
    });

    it('reads split UTF-8 frames and reports completion once', async () => {
      const data = Buffer.from('event:data\r\ndata:{"jsonrpc":"2.0","id":"s","result":{"x":"中文"}}\r\n\r\nevent:done\ndata:{"done":"go"}\n\n');
      const split = data.indexOf('中') + 1;
      mockAxiosInstance.post.mockResolvedValue({ data: Readable.from([data.subarray(0, split), data.subarray(split)]) });
      const events: any[] = [];
      await client.streamCall(new FunctionCall('s', 'go', {}), (event, tool) => events.push([event, tool.result]));
      expect(events).toEqual([['data', { x: '中文' }], ['done', { done: 'go' }]]);
    });

    it('closes an HTTP error stream without serializing its socket', async () => {
      const error = mockAxiosError(503);
      const body = new Readable({ read() {} });
      Object.assign(body, { socket: { stream: body } });
      error.response.data = body;
      mockAxiosInstance.post.mockRejectedValueOnce(error);
      await expect(client.streamCall(new FunctionCall('s', 'count', {}), jest.fn())).rejects.toThrow('HTTP 503');
      expect(body.destroyed).toBe(true);
    });

    it('does not signal success after a terminal error', async () => {
      const stream = Readable.from(['event:error\ndata:{"code":500,"message":"failed","id":"s"}\n\nevent:done\ndata:{}\n\n']);
      mockAxiosInstance.post.mockResolvedValueOnce({ data: stream });
      const emit = jest.fn();
      await expect(client.streamCall(new FunctionCall('s', 'count', {}), emit)).rejects.toThrow('failed');
      expect(emit).not.toHaveBeenCalled();
    });

    it('should stop a streaming call and throw CallStoppedException', async () => {
      const functionCall = new FunctionCall('stream-cancel', 'long_stream', {});
      const onToolReturn = jest.fn();

      const CanceledError = new Error('Canceled');
      CanceledError.name = 'CanceledError';
      mockedAxios.isAxiosError.mockImplementation((error: any) => {
        return error && (error.isAxiosError === true || error.name === 'CanceledError');
      });

      let rejectPromise: (reason?: any) => void;
      const mockPromise = new Promise((resolve, reject) => {
        rejectPromise = reject;
      });
      mockAxiosInstance.post.mockImplementation(async (url: any, data: any, config: { signal: AbortSignal }) => {
        config.signal.addEventListener('abort', () => {
          rejectPromise(CanceledError);
        });
        return mockPromise;
      });

      const streamPromise = client.streamCall(functionCall, onToolReturn);
      
      // Give the event listener a moment to attach
      await new Promise(resolve => process.nextTick(resolve));

      client.stopStreamCall();

      await expect(streamPromise).rejects.toThrow(CallStoppedException);
      expect(onToolReturn).not.toHaveBeenCalled();
    });

    it('should throw OpenToolServerCallException on stream error event', async () => {
      const functionCall = new FunctionCall('stream-error', 'error_function', {});
      const onToolReturn = jest.fn();

      const mockStream = new Readable({ read() {} });
      mockAxiosInstance.post.mockResolvedValue({ data: mockStream });

      const streamPromise = client.streamCall(functionCall, onToolReturn);

      process.nextTick(() => {
        const errorData = {
          jsonrpc: JSONRPC_VERSION,
          error: { code: -32000, message: 'Something went wrong on the server' },
          id: 'stream-error'
        };
        mockStream.push(`event:error\ndata:${JSON.stringify(errorData)}\n\n`);
      });

      await expect(streamPromise).rejects.toThrow(OpenToolServerCallException);
      await expect(streamPromise).rejects.toThrow('Something went wrong on the server');
    });
  });

    });

    
