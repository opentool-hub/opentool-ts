import { Expose, Type, Transform } from 'class-transformer';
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

  static fromJson(json: any): FunctionModel {
    const streamData = json.stream;
    let stream: { [key: string]: Return } | undefined = undefined;
    if (streamData) {
      stream = {};
      for (const key in streamData) {
        if (streamData.hasOwnProperty(key)) {
          stream[key] = Return.fromJson(streamData[key]);
        }
      }
    }

    return new FunctionModel(
      json.name,
      json.description,
      json.parameters ? json.parameters.map((param: any) => Parameter.fromJson(param)) : [],
      json.return ? Return.fromJson(json.return) : undefined,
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
      result.stream = {};
      for (const key in this.stream) {
        if (this.stream.hasOwnProperty(key)) {
          result.stream[key] = this.stream[key].toJson();
        }
      }
    }

    return result;
  }
}