import 'reflect-metadata';
import { Client, OpenToolClient, VersionDto, FunctionCall, ToolReturn, OpenTool, StatusInfo } from '../../src/index';

async function main(): Promise<void> {
  const client: Client = new OpenToolClient({ 
    port: 17002,
    apiKey: "bb31b6a6-1fda-4214-8cd6-b1403842070c" 
  });

  try {
    // Check Version
    const versionDto: VersionDto = await client.version();
    console.log('Version:', JSON.stringify(versionDto.toJson(), null, 2));

    // Call Tool
    const args = {};
    const functionCall = new FunctionCall("callId-0", "count", args);
    const toolReturn: ToolReturn = await client.call(functionCall);
    console.log('Call:', JSON.stringify(toolReturn.toJson(), null, 2));

    // StreamCall Tool
    const args1 = {};
    const functionCall1 = new FunctionCall("callId-1", "sequentiallyRead", args1);
    await client.streamCall(functionCall1, (event, toolReturn) => {
        console.log('StreamCall:', event, JSON.stringify(toolReturn.toJson(), null, 2));
    });

    // Load OpenTool
    const openTool: OpenTool | null = await client.load();
    console.log('Load:', JSON.stringify(openTool?.toJson(), null, 2));

    // Stop OpenTool
    const statusInfo: StatusInfo | null = await client.stop();
    console.log('Stop:', JSON.stringify(statusInfo?.toJson(), null, 2));

  } catch (error) {
    console.error('Client error:', error);
  }
}

main();