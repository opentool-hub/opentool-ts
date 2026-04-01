import { OpenTool } from '../models/opentool';

export abstract class Tool {
  async init(args?: { [key: string]: any } | null): Promise<{ [key: string]: any } | null | void> {
    return args ?? null;
  }

  abstract call(name: string, args?: { [key: string]: any }): Promise<{ [key: string]: any }>;

  async streamCall(name: string, args: any, sendEvent: (event: string, data: any) => void): Promise<void> {
    // Default implementation, can be overridden by subclasses
  }

  async load(): Promise<OpenTool | null> {
    return null;
  }

  async dispose(): Promise<void> {
    // Default implementation, can be overridden by subclasses
  }
}
