import { Expose, Type } from 'class-transformer';
import { SchemaResolver } from './schema';
import { Parameter } from './parameter';
import { Return } from './return';

export class FunctionModel {
  @Expose()
  name: string;

  @Expose()
  description: string;

  @Expose()
  @Type(() => Parameter)
  parameters: Parameter[];

  @Expose({ name: 'return' })
  @Type(() => Return)
  return_?: Return;

  @Expose()
  @Type(() => Return)
  stream?: {[eventName: string]: Return;};

  constructor(name: string, description: string, parameters: Parameter[], return_?: Return, stream?: {[eventName: string]: Return;}) {
    this.name = name;
    this.description = description;
    this.parameters = parameters;
    this.return_ = return_;
    this.stream = stream;
  }

  static fromJson(json: any, resolver?: SchemaResolver): FunctionModel {
    if (typeof json?.name !== 'string' || typeof json.description !== 'string' || !Array.isArray(json.parameters)) {
      throw new Error('Expected a function with name, description and parameters');
    }
    if (json.stream != null && (typeof json.stream !== 'object' || Array.isArray(json.stream))) {
      throw new Error('Expected a map of stream return objects');
    }
    const stream = json.stream == null ? undefined : Object.fromEntries(
      Object.entries(json.stream).map(([key, value]) => [key, Return.fromJson(value, resolver)])
    );

    return new FunctionModel(
      json.name,
      json.description,
      json.parameters.map((param: any) => Parameter.fromJson(param, resolver)),
      json.return != null ? Return.fromJson(json.return, resolver) : undefined,
      stream
    );
  }

  toJson(): any {
    const result: any = {
      name: this.name,
      description: this.description,
      parameters: this.parameters.map(param => param.toJson())
    };

    if (this.return_ !== undefined) {
      result.return = this.return_.toJson();
    }

    if (this.stream !== undefined) {
      result.stream = Object.fromEntries(
        Object.entries(this.stream).map(([key, value]) => [key, value.toJson()])
      );
    }

    return result;
  }
}
