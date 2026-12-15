import { Expose, Type } from 'class-transformer';
import { Schema, SchemaResolver } from './schema';

export class Return {  
  @Expose()
  name: string;

  @Expose()
  description?: string;

  @Expose()
  @Type(() => Schema)
  schema: Schema;

  constructor(name: string, schema: Schema, description?: string) {
    this.name = name;
    this.schema = schema;
    this.description = description;
  }

  static fromJson(json: any, resolver?: SchemaResolver): Return {
    if (typeof json?.name !== 'string' || (json.description != null && typeof json.description !== 'string')) {
      throw new Error('Invalid return');
    }
    return new Return(
      json.name,
      Schema.fromJson(json.schema, resolver),
      json.description
    );
  }

  toJson(): any {
    const result: any = {
      name: this.name,
      schema: this.schema.toJson()
    };

    if (this.description !== undefined) {
      result.description = this.description;
    }

    return result;
  }
}
