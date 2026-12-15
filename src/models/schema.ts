import Ajv, { ValidateFunction } from 'ajv';
import Ajv2019 from 'ajv/dist/2019';
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';

export class SchemaType {
  static readonly BOOLEAN = 'boolean';
  static readonly INTEGER = 'integer';
  static readonly NUMBER = 'number';
  static readonly STRING = 'string';
  static readonly ARRAY = 'array';
  static readonly OBJECT = 'object';
  static readonly NULL = 'null';
}

export type SchemaValue = boolean | Record<string, any>;
export type SchemaReferenceResolver = (uri: string) => SchemaValue | null | undefined;

const base = 'https://opentool.invalid/schemas/';
const localUri = (name: string) => base + encodeURIComponent(name);
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const object = (v: unknown): v is Record<string, any> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

function reference(ref: string): [string, string] {
  const [name, ...path] = ref.slice('#/schemas/'.length).split('/');
  return [decodeURIComponent(name).replace(/~1/g, '/').replace(/~0/g, '~'), path.length ? '#/' + path.join('/') : ''];
}

// Rewrite only schema positions. A $ref inside const, enum or an annotation is literal data.
function normalize(schema: SchemaValue): SchemaValue {
  if (!object(schema)) return schema;
  const result = { ...schema };
  for (const key of ['$ref', '$dynamicRef', '$recursiveRef']) {
    const ref = schema[key];
    if (typeof ref === 'string' && ref.startsWith('#/schemas/')) {
      const [name, suffix] = reference(ref);
      result[key] = localUri(name) + suffix;
    }
  }
  for (const key of ['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas', 'dependencies']) {
    if (object(schema[key])) {
      result[key] = Object.fromEntries(Object.entries(schema[key]).map(([k, v]) => [k, normalize(v as SchemaValue)]));
    }
  }
  for (const key of ['allOf', 'oneOf', 'anyOf', 'prefixItems', 'items']) {
    if (Array.isArray(schema[key])) result[key] = schema[key].map(normalize);
  }
  for (const key of ['not', 'if', 'then', 'else', 'items', 'additionalItems', 'contains', 'additionalProperties',
    'propertyNames', 'unevaluatedItems', 'unevaluatedProperties', 'contentSchema']) {
    if (object(schema[key])) result[key] = normalize(schema[key]);
  }
  return result;
}

export class SchemaResolver {
  private readonly engines = new Map<string, Ajv>();
  private readonly definitions: Record<string, SchemaValue>;

  constructor(definitions: Record<string, SchemaValue> = {}, private readonly resolve?: SchemaReferenceResolver) {
    if (!object(definitions)) throw new Error('schemas: expected an object');
    this.definitions = clone(definitions);
  }

  view(value: SchemaValue): Record<string, any> {
    const layers = [];
    const seen = new Set<string>();
    while (object(value)) {
      layers.unshift(value);
      const ref = value.$ref;
      if (typeof ref !== 'string' || !ref.startsWith('#/schemas/') || seen.has(ref)) break;
      seen.add(ref);
      const [name, suffix] = reference(ref);
      if (suffix) break;
      value = this.definitions[name];
    }
    return Object.assign({}, ...layers);
  }

  compile(value: SchemaValue, formats: boolean): ValidateFunction {
    const dialect = object(value) ? value.$schema ?? '' : '';
    const key = dialect + ':' + formats;
    let engine = this.engines.get(key);
    if (!engine) {
      const options = { strict: false, allErrors: true, validateFormats: formats, addUsedSchema: false };
      const Engine = dialect.includes('draft-07') ? Ajv : dialect.includes('2019-09') ? Ajv2019 : Ajv2020;
      engine = new Engine(options);
      if (formats) addFormats(engine);
      this.engines.set(key, engine);
      for (const [name, schema] of Object.entries(this.definitions)) {
        engine.addSchema(normalize(schema), localUri(name));
      }
    }
    const input = normalize(value);
    const visited = new Set<string>();
    for (;;) {
      try {
        return engine.compile(input);
      } catch (error) {
        if (!(error instanceof Ajv.MissingRefError)) throw error;
        const uri = error.missingSchema;
        if (uri.startsWith(base)) throw new Error('#ref not found: #/schemas/' + decodeURIComponent(uri.slice(base.length)));
        if (visited.has(uri)) throw error;
        visited.add(uri);
        const external = this.resolve?.(uri);
        if (external == null) throw new Error('#ref format exception: ' + error.missingRef);
        engine.addSchema(normalize(external), uri);
      }
    }
  }
}

export class Schema {
  private readonly raw: SchemaValue;
  private readonly view: Record<string, any>;
  private readonly check: ValidateFunction;
  private checkFormats?: ValidateFunction;
  private children?: Record<string, Schema>;
  private item?: Schema;

  constructor(
    type: string | SchemaValue, description?: string, properties?: Record<string, Schema>,
    items?: Schema, enum_?: any[], required?: string[],
    private readonly resolver = SchemasSingleton.resolver
  ) {
    if (typeof type === 'string') {
      this.raw = clone({
        type, description, items: items?.toJson(), enum: enum_, required,
        properties: properties && Object.fromEntries(Object.entries(properties).map(([k, v]) => [k, v.toJson()]))
      });
      this.children = properties;
      this.item = items;
    } else {
      this.raw = clone(type);
    }
    this.check = resolver.compile(this.raw, false);
    this.view = resolver.view(this.raw);
  }

  static fromJson(json: SchemaValue, resolver = SchemasSingleton.resolver): Schema {
    if (typeof json !== 'boolean' && !object(json)) throw new Error('Expected a schema object or boolean');
    return new Schema(json, undefined, undefined, undefined, undefined, undefined, resolver);
  }

  get type(): string { return this.typeUnion?.[0] ?? this.view.type ?? ''; }
  get typeUnion(): string[] | undefined { return Array.isArray(this.view.type) ? this.view.type : undefined; }
  get description(): string | undefined { return this.view.description; }
  get enum_(): any[] | undefined { return this.view.enum; }
  get required(): string[] | undefined { return this.view.required; }
  get isBooleanSchema(): boolean { return typeof this.raw === 'boolean'; }

  get properties(): Record<string, Schema> | undefined {
    if (!this.children && this.view.properties) {
      this.children = Object.fromEntries(Object.entries(this.view.properties)
        .map(([name, value]) => [name, Schema.fromJson(value as SchemaValue, this.resolver)]));
    }
    return this.children;
  }

  get items(): Schema | undefined {
    if (!this.item && this.view.items !== undefined && !Array.isArray(this.view.items)) {
      this.item = Schema.fromJson(this.view.items, this.resolver);
    }
    return this.item;
  }

  toJson(): SchemaValue { return clone(this.raw); }
  toJSON(): SchemaValue { return this.toJson(); }

  validate(instance: unknown, validateFormats = false) {
    const check = validateFormats ? this.checkFormats ??= this.resolver.compile(this.raw, true) : this.check;
    const isValid = check(instance);
    return { isValid, errors: (check.errors ?? []).map(e => (e.instancePath || '/') + ' ' + e.message) };
  }

  isValid(instance: unknown, validateFormats = false): boolean {
    return this.validate(instance, validateFormats).isValid;
  }
}

// Compatibility for standalone Schema.fromJson calls only. OpenTool always supplies its own resolver.
export class SchemasSingleton {
  static resolver = new SchemaResolver();
  private static _schemas: Record<string, Schema> = {};

  static initInstance(definitions: Record<string, SchemaValue>): void {
    const resolver = new SchemaResolver(definitions);
    this._schemas = Object.fromEntries(Object.entries(definitions)
      .map(([name, value]) => [name, Schema.fromJson(value, resolver)]));
    this.resolver = resolver;
  }

  static getInstance(): Record<string, Schema> { return this._schemas; }
}
