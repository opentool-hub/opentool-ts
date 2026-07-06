import {
  CLI_ARGUMENT_APIKEYS,
  CLI_ARGUMENT_HOST,
  CLI_ARGUMENT_PORT,
  CLI_ARGUMENT_TAG,
} from '../../src/dto';
import { CliArguments } from '../../src/server/cli-arguments';

describe('CliArguments', () => {
  it('should parse built-in server options', () => {
    const cliArguments = new CliArguments([
      `--${CLI_ARGUMENT_TAG}`,
      '1.0.0',
      `--${CLI_ARGUMENT_HOST}`,
      '127.0.0.1',
      `--${CLI_ARGUMENT_PORT}=17002`,
      `--${CLI_ARGUMENT_APIKEYS}`,
      'key-1',
      `--${CLI_ARGUMENT_APIKEYS}`,
      'key-2'
    ]);

    const parsed = cliArguments.parse();

    expect(parsed).toEqual({
      [CLI_ARGUMENT_TAG]: '1.0.0',
      [CLI_ARGUMENT_HOST]: '127.0.0.1',
      [CLI_ARGUMENT_PORT]: '17002',
      [CLI_ARGUMENT_APIKEYS]: ['key-1', 'key-2'],
    });
  });

  it('should parse custom single and multi options', () => {
    const cliArguments = new CliArguments([
      '--mode',
      'demo',
      '--values',
      'foo,bar',
      '--values',
      'baz'
    ])
      .addCustomOption('mode')
      .addCustomMultiOption('values');

    const parsed = cliArguments.parse();

    expect(parsed).toEqual({
      mode: 'demo',
      values: ['foo', 'bar', 'baz']
    });
  });

  it('should resolve aliases to canonical option names', () => {
    const cliArguments = new CliArguments([
      '--m',
      'demo',
      '--s',
      'foo'
    ])
      .addCustomOption('mode', { aliases: ['m'] })
      .addCustomMultiOption('seed', { aliases: ['s'], splitCommas: false });

    const parsed = cliArguments.parse();

    expect(parsed).toEqual({
      mode: 'demo',
      seed: ['foo']
    });
  });

  it('should ignore unknown tokens and missing values', () => {
    const cliArguments = new CliArguments([
      '--unknown',
      'value',
      '--mode',
      '--seed',
      `--${CLI_ARGUMENT_PORT}`,
      '17003'
    ])
      .addCustomOption('mode')
      .addCustomMultiOption('seed', { splitCommas: false });

    const parsed = cliArguments.parse();

    expect(parsed).toEqual({
      seed: [],
      [CLI_ARGUMENT_PORT]: '17003'
    });
  });
});
