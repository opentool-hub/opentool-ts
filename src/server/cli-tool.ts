import { Tool } from '../tool/tool';

export abstract class CliTool extends Tool {
  async initArgs(
    args?: { [key: string]: any } | null
  ): Promise<{ [key: string]: any } | null> {
    return args ?? null;
  }
}
