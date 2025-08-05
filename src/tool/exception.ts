export class FunctionNotSupportedException extends Error {
  readonly code: number = 405;
  readonly message: string;

  constructor(functionName: string) {
    const message = `Function Not Supported: ${functionName}`;
    super(message);
    this.message = message;
    this.name = 'FunctionNotSupportedException';
  }

  toJson(): any {
    return {
      code: this.code,
      message: this.message
    };
  }

  toString(): string {
    return JSON.stringify(this.toJson());
  }
}

export class InvalidArgumentsException extends Error {
  readonly code: number = 400;
  readonly message: string;

  constructor(args?: { [key: string]: any }) {
    const message = `Invalid Arguments: ${JSON.stringify(args)}`;
    super(message);
    this.message = message;
    this.name = 'InvalidArgumentsException';
  }

  toJson(): any {
    return {
      code: this.code,
      message: this.message
    };
  }

  toString(): string {
    return JSON.stringify(this.toJson());
  }
}

export class ToolBreakException extends Error {
  readonly code: number = 500;
  readonly message: string;

  constructor(message?: string) {
    const errorMessage = message || 'Tool break exception';
    super(errorMessage);
    this.message = errorMessage;
    this.name = 'ToolBreakException';
  }

  toJson(): any {
    return {
      code: this.code,
      message: this.message
    };
  }

  toString(): string {
    return JSON.stringify(this.toJson());
  }
}

export class JsonParserException extends Error {
  readonly code: number = 404;
  readonly message: string = "Json Parser NOT implement";

  constructor() {
    super("Json Parser NOT implement");
    this.name = 'JsonParserException';
  }

  toJson(): any {
    return {
      code: this.code,
      message: this.message
    };
  }

  toString(): string {
    return JSON.stringify(this.toJson());
  }
}