import 'reflect-metadata';
import {
  CLI_ARGUMENT_APIKEYS,
  CLI_ARGUMENT_HOST,
  CLI_ARGUMENT_PORT,
  CLI_ARGUMENT_TAG,
  CliArguments,
  CliTool,
  OpenToolServer,
  Server
} from '../../src/index';
import { MockTool } from './mock-tool';

const TOOL_PORT = 17002;
const TOOL_API_KEYS = [
  "6621c8a3-2110-4e6a-9d62-70ccd467e789",
  "bb31b6a6-1fda-4214-8cd6-b1403842070c"
];

async function main(): Promise<void> {
  const cliArgs = process.argv.length > 2 ? process.argv.slice(2) : [
    '--newValues',
    'Foo',
    '--newValues',
    'bar',
    `--${CLI_ARGUMENT_TAG}`,
    '1.0.0',
    `--${CLI_ARGUMENT_HOST}`,
    '0.0.0.0',
    `--${CLI_ARGUMENT_PORT}`,
    `${TOOL_PORT}`,
    `--${CLI_ARGUMENT_APIKEYS}`,
    TOOL_API_KEYS[0],
    `--${CLI_ARGUMENT_APIKEYS}`,
    TOOL_API_KEYS[1]
  ];

  const cliArguments = new CliArguments(cliArgs)
    .addCustomMultiOption('newValues');

  const tool: CliTool = new MockTool();
  const server: Server = new OpenToolServer(tool, '0.0.1', {
    cliArguments
  });
  
  await server.start();
}

main().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
