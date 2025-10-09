import {
  ResponseNullException,
  ErrorNullException,
  OpenToolServerUnauthorizedException,
  OpenToolServerNoAccessException,
  OpenToolServerCallException,
  CallStoppedException
} from '../../src/client/exception';

describe('ResponseNullException', () => {
  it('should create exception with code', () => {
    const ex = new ResponseNullException(500);
    expect(ex.code).toBe(500);
    expect(ex.message).toBe('Response is null');
    expect(ex.name).toBe('ResponseNullException');
  });

  it('should extend Error', () => {
    const ex = new ResponseNullException(500);
    expect(ex).toBeInstanceOf(Error);
  });

  it('should serialize exception to JSON', () => {
    const ex = new ResponseNullException(500);
    const json = ex.toJson();
    expect(json).toEqual({
      code: 500,
      message: 'Response is null'
    });
  });
});

describe('ErrorNullException', () => {
  it('should create exception with code', () => {
    const ex = new ErrorNullException(500);
    expect(ex.code).toBe(500);
    expect(ex.message).toBe('Error is null');
    expect(ex.name).toBe('ErrorNullException');
  });
});

describe('OpenToolServerUnauthorizedException', () => {
  it('should create exception with default values', () => {
    const ex = new OpenToolServerUnauthorizedException();
    expect(ex.code).toBe(401);
    expect(ex.message).toBe('Please check API Key is VALID or NOT');
    expect(ex.name).toBe('OpenToolServerUnauthorizedException');
  });
});

describe('OpenToolServerNoAccessException', () => {
  it('should create exception with default values', () => {
    const ex = new OpenToolServerNoAccessException();
    expect(ex.code).toBe(404);
    expect(ex.message).toBe('Please check OpenTool Server is RUNNING or NOT');
    expect(ex.name).toBe('OpenToolServerNoAccessException');
  });
});

describe('OpenToolServerCallException', () => {
  it('should create exception with custom message', () => {
    const ex = new OpenToolServerCallException('Custom error');
    expect(ex.message).toBe('Custom error');
    expect(ex.name).toBe('OpenToolServerCallException');
  });
});

describe('CallStoppedException', () => {
  it('should create exception with default message', () => {
    const ex = new CallStoppedException();
    expect(ex.message).toBe('Call stopped by user');
    expect(ex.name).toBe('CallStoppedException');
  });

  it('should extend Error', () => {
    const ex = new CallStoppedException();
    expect(ex).toBeInstanceOf(Error);
  });

  it('should serialize exception to JSON', () => {
    const ex = new CallStoppedException();
    const json = ex.toJson();
    expect(json).toEqual({
      message: 'Call stopped by user'
    });
  });
});
