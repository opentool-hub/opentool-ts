import { Expose, Type } from 'class-transformer';
import { Schema, SchemaResolver } from './schema';

export class Parameter {
  @Expose()
  name: string;

  @Expose()
  description?: string;

  @Expose()
  @Type(() => Schema)
  schema: Schema;

  @Expose()
  required: boolean;

  constructor(name: string, schema: Schema, required = false, description?: string) {
    this.name = name;
    this.schema = schema;
    this.required = required;
    this.description = description;
  }

  static fromJson(json: any, resolver?: SchemaResolver): Parameter {
    if (typeof json?.name !== 'string' || (json.required != null && typeof json.required !== 'boolean') ||
        (json.description != null && typeof json.description !== 'string')) {
      throw new Error('Invalid parameter');
    }
    return new Parameter(
      json.name,
      Schema.fromJson(json.schema, resolver),
      json.required ?? false,
      json.description
    );
  }

  toJson(): any {
    const result: any = {
      name: this.name,
      schema: this.schema.toJson(),
      required: this.required
    };

    if (this.description !== undefined) {
      result.description = this.description;
    }

    return result;
  }
}
