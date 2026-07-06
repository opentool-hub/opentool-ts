import {
  CLI_ARGUMENT_APIKEYS,
  CLI_ARGUMENT_HOST,
  CLI_ARGUMENT_PORT,
  CLI_ARGUMENT_TAG
} from '../../src/dto';
import { CliArguments } from '../../src/server/cli-arguments';
import { OpenToolServer } from '../../src/server/opentool-server';
import { CliTool } from '../../src/server/cli-tool';

class TestCliTool extends CliTool {
  public initArgsPayload: { [key: string]: any } | null = null;
  public initPayload: { [key: string]: any } | null = null;

  async initArgs(args?: { [key: string]: any } | null): Promise<{ [key: string]: any } | null> {
    this.initArgsPayload = args ?? null;
    return {
      ...(args ?? {}),
      transformed: 'true'
    };
  }

  async init(args?: { [key: string]: any } | null): Promise<{ [key: string]: any } | null> {
    this.initPayload = args ?? null;
    return this.initPayload;
  }

  async call(name: string, args?: { [key: string]: any }): Promise<{ [key: string]: any }> {
    void name;
    void args;
    return this.initPayload ?? {};
  }
}

describe('OpenToolServer CLI integration', () => {
  it('should apply CLI options and pass parsed args to the tool', async () => {
    const tool = new TestCliTool();
    const cliArguments = new CliArguments([
      `--${CLI_ARGUMENT_TAG}`,
      '2.0.0',
      `--${CLI_ARGUMENT_HOST}`,
      '127.0.0.1',
      `--${CLI_ARGUMENT_PORT}`,
      '9561',
      `--${CLI_ARGUMENT_APIKEYS}`,
      'secret-key',
      '--seed',
      'foo',
      '--seed',
      'bar'
    ]).addCustomMultiOption('seed', { splitCommas: false });

    const server = new OpenToolServer(tool, '1.0.0', { cliArguments });

    await (server as any).initCli();

    expect((server as any).version).toBe('2.0.0');
    expect((server as any).ip).toBe('127.0.0.1');
    expect((server as any).port).toBe(9561);
    expect((server as any).apiKeys).toEqual(['secret-key']);
    expect(tool.initArgsPayload).toEqual({
      [CLI_ARGUMENT_TAG]: '2.0.0',
      [CLI_ARGUMENT_HOST]: '127.0.0.1',
      [CLI_ARGUMENT_PORT]: '9561',
      [CLI_ARGUMENT_APIKEYS]: ['secret-key'],
      seed: ['foo', 'bar']
    });
    expect(tool.initPayload).toEqual({
      [CLI_ARGUMENT_TAG]: '2.0.0',
      [CLI_ARGUMENT_HOST]: '127.0.0.1',
      [CLI_ARGUMENT_PORT]: '9561',
      [CLI_ARGUMENT_APIKEYS]: ['secret-key'],
      seed: ['foo', 'bar'],
      transformed: 'true'
    });
  });
});
