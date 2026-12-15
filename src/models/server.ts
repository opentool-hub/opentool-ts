import { Expose } from 'class-transformer';

export class Server {
  @Expose()
  url: string;

  @Expose()
  description?: string;

  constructor(url: string, description?: string) {
    this.url = url;
    this.description = description;
  }

  static fromJson(json: any): Server {
    if (json.description != null && typeof json.description !== 'string') {
      throw new Error('Expected a string for server.description');
    }
    return new Server(
      json.url,
      json.description
    );
  }

  toJson(): any {
    return {
      url: this.url,
      ...(this.description != null && { description: this.description })
    };
  }
}
