export class ResponseNullException extends Error {
  readonly code: number;
  readonly message: string = 'Response is null';

  constructor(code: number) {
    super('Response is null');
    this.code = code;
    this.name = 'ResponseNullException';
  }

  toJson(): any {
    return {
      code: this.code,
      message: this.message
    };
  }
}

export class ErrorNullException extends Error {
  readonly code: number;
  readonly message: string = 'Error is null';

  constructor(code: number) {
    super('Error is null');
    this.code = code;
    this.name = 'ErrorNullException';
  }

  toJson(): any {
    return {
      code: this.code,
      message: this.message
    };
  }
}

export class OpenToolServerUnauthorizedException extends Error {
  readonly code: number = 401;
  readonly message: string = "Please check API Key is VALID or NOT";

  constructor() {
    super("Please check API Key is VALID or NOT");
    this.name = 'OpenToolServerUnauthorizedException';
  }

  toJson(): any {
    return {
      code: this.code,
      message: this.message
    };
  }
}

export class OpenToolServerNoAccessException extends Error {
  readonly code: number = 404;
  readonly message: string = "Please check OpenTool Server is RUNNING or NOT";

  constructor() {
    super("Please check OpenTool Server is RUNNING or NOT");
    this.name = 'OpenToolServerNoAccessException';
  }

  toJson(): any {
    return {
      code: this.code,
      message: this.message
    };
  }
}

export class OpenToolServerCallException extends Error {
  readonly message: string;

  constructor(message: string) {
    super(message);
    this.message = message;
    this.name = 'OpenToolServerCallException';
  }

  toJson(): any {
    return {
      message: this.message
    };
  }
}