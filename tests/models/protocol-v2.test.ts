import { OpenTool, Schema } from '../../src/opentool-schema';

const doc = {
  opentool: '2.0.0', info: { title: 'Test', version: '1' },
  functions: [{
    name: 'read', description: 'Read', parameters: [{ name: 'n', schema: { $ref: '#/schemas/Limit' } }],
    stream: { data: { name: 'v', schema: false } }
  }],
  schemas: {
    Limit: { $ref: '#/schemas/Value' },
    Value: { oneOf: [{ type: 'integer', minimum: 10 }, { type: 'null' }], 'x-id': 1 }
  }
};

test('validates and round trips a document without expanding forward references', () => {
  const tool = OpenTool.fromJson(doc);
  const param = tool.functions[0].parameters[0];
  expect(param.required).toBe(false);
  expect(param.schema.isValid(9)).toBe(false);
  expect(param.schema.isValid(10)).toBe(true);
  expect(param.schema.isValid(null)).toBe(true);
  expect(param.schema.toJson()).toEqual({ $ref: '#/schemas/Limit' });
  expect(JSON.parse(JSON.stringify(param.schema))).toEqual({ $ref: '#/schemas/Limit' });
  expect(JSON.parse(JSON.stringify(tool))).toEqual(tool.toJson());
  expect(tool.toJson().schemas).toEqual(doc.schemas);
  expect(tool.toJson().functions[0].stream.data.schema).toBe(false);
  expect(() => OpenTool.fromJson({ ...doc, schemas: {} })).toThrow();
});

test('validates optional descriptions and preserves empty strings', () => {
  const info = { ...doc.info, description: '' };
  const server = { url: 'http://localhost:17001/opentool', description: '' };
  expect(OpenTool.fromJson({ ...doc, info, server }).toJson()).toMatchObject({ info, server });
  expect(() => OpenTool.fromJson({ ...doc, info: { ...info, description: 1 } })).toThrow();
  expect(() => OpenTool.fromJson({ ...doc, server: { ...server, description: [] } })).toThrow();
  const fn = doc.functions[0];
  const invalid = { name: 'v', schema: true, description: false };
  for (const fields of [{ parameters: [invalid] }, { return: invalid }, { stream: { data: invalid } }]) {
    expect(() => OpenTool.fromJson({ ...doc, functions: [{ ...fn, ...fields }] })).toThrow();
  }
});

test('validates recursive references, local definitions, external resources and formats', () => {
  const tool = OpenTool.fromJson({ ...doc, schemas: {
    Limit: { type: 'object', properties: { child: { $ref: '#/schemas/Limit' } } }
  } });
  expect(tool.schemas!.Limit.isValid({ child: { child: 1 } })).toBe(false);
  const local = Schema.fromJson({ $defs: { yes: { const: true } }, $ref: '#/$defs/yes' });
  expect(local.isValid(false)).toBe(false);
  expect(Schema.fromJson({ const: { $ref: '#/schemas/Fake' } }).isValid({ $ref: '#/schemas/Fake' })).toBe(true);
  const external = OpenTool.fromJson({ ...doc, schemas: { Limit: { $ref: 'https://example.org/limit' } } },
    uri => uri === 'https://example.org/limit' ? { const: 2 } : null);
  expect(external.schemas!.Limit.isValid(2)).toBe(true);
  const email = Schema.fromJson({ type: ['string', 'null'], format: 'email' });
  expect(email.isValid('bad')).toBe(true);
  expect(email.isValid('bad', true)).toBe(false);
});
