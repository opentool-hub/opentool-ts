import * as fs from 'fs/promises';
import { OpenTool } from '../models/opentool';
import { SchemaReferenceResolver, SchemasSingleton } from '../models/schema';

export class OpenToolJsonLoader {
  constructor(private readonly resolver?: SchemaReferenceResolver) {}

  async load(jsonString: string): Promise<OpenTool> {
    const doc = JSON.parse(jsonString);
    const tool = OpenTool.fromJson(doc, this.resolver);
    if (doc.schemas && !this.resolver) SchemasSingleton.initInstance(doc.schemas);
    return tool;
  }

  async loadFromFile(jsonPath: string): Promise<OpenTool> {
    return this.load(await fs.readFile(jsonPath, 'utf-8'));
  }
}
