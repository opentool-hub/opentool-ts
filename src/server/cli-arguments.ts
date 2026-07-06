import {
  CLI_ARGUMENT_APIKEYS,
  CLI_ARGUMENT_HOST,
  CLI_ARGUMENT_PORT,
  CLI_ARGUMENT_TAG,
} from '../dto';

type CliArgumentValue = string | string[];

type OptionConfig = {
  aliases: string[];
  multiple: boolean;
  splitCommas: boolean;
};

export class CliArguments {
  private readonly args: string[];
  private readonly options = new Map<string, OptionConfig>([
    [CLI_ARGUMENT_TAG, { aliases: [], multiple: false, splitCommas: false }],
    [CLI_ARGUMENT_HOST, { aliases: [], multiple: false, splitCommas: false }],
    [CLI_ARGUMENT_PORT, { aliases: [], multiple: false, splitCommas: false }],
    [CLI_ARGUMENT_APIKEYS, { aliases: [], multiple: true, splitCommas: true }],
  ]);
  private readonly aliasToName = new Map<string, string>();

  constructor(args: string[]) {
    this.args = args;
    this.aliasToName.set(CLI_ARGUMENT_TAG, CLI_ARGUMENT_TAG);
    this.aliasToName.set(CLI_ARGUMENT_HOST, CLI_ARGUMENT_HOST);
    this.aliasToName.set(CLI_ARGUMENT_PORT, CLI_ARGUMENT_PORT);
    this.aliasToName.set(CLI_ARGUMENT_APIKEYS, CLI_ARGUMENT_APIKEYS);
  }

  addCustomOption(
    name: string,
    params?: {
      aliases?: string[];
    }
  ): this {
    this.registerOption(name, false, false, params?.aliases);
    return this;
  }

  addCustomMultiOption(
    name: string,
    params?: {
      aliases?: string[];
      splitCommas?: boolean;
    }
  ): this {
    this.registerOption(name, true, params?.splitCommas ?? true, params?.aliases);
    return this;
  }

  parse(): Record<string, CliArgumentValue> {
    const parsed: Record<string, CliArgumentValue> = {};

    for (let index = 0; index < this.args.length; index += 1) {
      const token = this.args[index];
      if (!token.startsWith('--')) {
        continue;
      }

      const { name, inlineValue } = this.parseToken(token);
      const resolvedName = this.resolveName(name);
      const option = this.options.get(resolvedName);
      if (!option) {
        continue;
      }

      let value = inlineValue;
      if (value === undefined && index + 1 < this.args.length && !this.args[index + 1].startsWith('--')) {
        value = this.args[index + 1];
        index += 1;
      }

      if (option.multiple) {
        const existing = (parsed[resolvedName] as string[] | undefined) ?? [];
        const nextValues = value === undefined
          ? []
          : option.splitCommas
            ? this.splitValues(value)
            : [value];
        parsed[resolvedName] = existing.concat(nextValues);
        continue;
      }

      if (value !== undefined) {
        parsed[resolvedName] = value;
      }
    }

    return parsed;
  }

  private registerOption(name: string, multiple: boolean, splitCommas: boolean, aliases?: string[]): void {
    this.options.set(name, { aliases: aliases ?? [], multiple, splitCommas });
    this.aliasToName.set(name, name);

    for (const alias of aliases ?? []) {
      this.aliasToName.set(alias, name);
    }
  }

  private resolveName(nameOrAlias: string): string {
    return this.aliasToName.get(nameOrAlias) ?? nameOrAlias;
  }

  private parseToken(token: string): { name: string; inlineValue?: string } {
    const trimmed = token.slice(2);
    const equalIndex = trimmed.indexOf('=');

    if (equalIndex === -1) {
      return { name: trimmed };
    }

    return {
      name: trimmed.slice(0, equalIndex),
      inlineValue: trimmed.slice(equalIndex + 1),
    };
  }

  private splitValues(value: string): string[] {
    return value
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }
}
