import { Expose, Transform } from 'class-transformer';

export class Info {
  @Expose()
  title: string;

  @Expose()
  description?: string;

  @Expose()
  version: string;

  @Expose()
  host?: string;

  @Expose()
  port?: number;

  constructor(title: string, version: string, description?: string, host?: string, port?: number) {
    this.title = title;
    this.version = version;
    this.description = description;
    this.host = host;
    this.port = port;
  }

  static fromJson(json: any): Info {
    return new Info(
      json.title,
      json.version,
      json.description,
      json.host,
      json.port
    );
  }

  toJson(): any {
    const result: any = {
      title: this.title,
      version: this.version
    };
    
    if (this.description !== undefined) {
      result.description = this.description;
    }

    if (this.host !== undefined) {
      result.host = this.host;
    }

    if (this.port !== undefined) {
      result.port = this.port;
    }

    
    return result;
  }
}