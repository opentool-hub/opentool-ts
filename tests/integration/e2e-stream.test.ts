import { OpenToolServer } from '../../src/server/opentool-server';
import { OpenToolClient } from '../../src/client/opentool-client';
import { Tool } from '../../src/tool/tool';
import { OpenTool } from '../../src/models/opentool';
import { Info } from '../../src/models/info';
import { FunctionModel } from '../../src/models/function-model';
import { FunctionCall, ToolReturn } from '../../src/llm/model';
import { EventType } from '../../src/tool/model';
import { Return } from '../../src/models/return';
import { Schema } from '../../src/models/schema';
import { StatusInfo } from '../../src/dto';
import { Parameter } from '../../src/models/parameter';

class StreamTestTool extends Tool {
  async call(name: string, args?: { [key: string]: any; }): Promise<{ [key: string]: any; }> {
    if (name === 'countdown') {
        return { result: 'This is a stream-only function' };
    }
    throw new Error("Method not implemented.");
  }
  async streamCall(name: string, args: any, sendEvent: (event: string, data: any) => void): Promise<void> {
    if (name === 'countdown') {
      let count = args.from as number;
      const interval = setInterval(() => {
        if (count >= 0) {
          sendEvent(EventType.DATA, { count });
          count--;
        } else {
          clearInterval(interval);
          sendEvent(EventType.DONE, {});
        }
      }, 100);
    } else {
      sendEvent(EventType.ERROR, { message: 'Function not supported' });
    }
  }

  async load(): Promise<OpenTool | null> {
    const info = new Info('Stream Test Tool', '1.0.0', 'A tool for testing streaming');
    const countdownFunction = new FunctionModel(
      'countdown',
      'Counts down from a number',
      [new Parameter('from', new Schema('integer'), true)],
      undefined,
      {
        [EventType.DATA]: new Return('count', new Schema('integer'))
      }
    );
    return new OpenTool('1.0.0', info, undefined, [countdownFunction]);
  }
}

describe('End-to-End Stream and Stop Integration Tests', () => {
  let openToolServer: OpenToolServer;
  let client: OpenToolClient;
  const testPort = 9557;

  beforeEach(async () => {
    const tool = new StreamTestTool();
    openToolServer = new OpenToolServer(tool, '1.0.0', {
      ip: '127.0.0.1',
      port: testPort,
    });
    await openToolServer.start();
    client = new OpenToolClient({
      host: `http://127.0.0.1:${testPort}/opentool`,
    });
    await new Promise(resolve => setTimeout(resolve, 100));
  }, 10000);

  afterEach(async () => {
    await openToolServer.stop();
  });

  it('should handle streamCall correctly', (done) => {
    const functionCall = new FunctionCall('stream-test-1', 'countdown', { from: 3 });
    const events: { event: string, data: any }[] = [];

    client.streamCall(functionCall, (event: string, toolReturn: ToolReturn) => {
      events.push({ event, data: toolReturn.result });
      if (event === EventType.DONE) {
        expect(events.some(e => e.event === EventType.START)).toBe(true);
        expect(events.filter(e => e.event === EventType.DATA).length).toBe(4);
        expect(events.find(e => e.event === EventType.DATA && e.data.count === 3)).toBeDefined();
        expect(events.find(e => e.event === EventType.DATA && e.data.count === 0)).toBeDefined();
        done();
      }
    });
  }, 15000);

  it('should stop the server correctly', async () => {
    const statusInfo: StatusInfo | null = await client.stop();
    expect(statusInfo).not.toBeNull();
    expect(statusInfo?.status).toBe('stopped');

    // After stopping, the server should not be accessible
    await expect(client.version()).rejects.toThrow();
  });
});