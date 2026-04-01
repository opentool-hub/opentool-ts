import {
  CLI_ARGUMENT_APIKEYS,
  CLI_ARGUMENT_HOST,
  CLI_ARGUMENT_PORT,
  CLI_ARGUMENT_TAG
} from '../dto';

type OptionConfig = {
  aliases: string[];
  multiple: boolean;
};

type CommonOptionParams = {
  aliases?: string[];
};

export class CliArguments {
  private readonly args: string[];
  private readonly options = new Map<string, OptionConfig>();
  private readonly aliasToName = new Map<string, string>();

  constructor(args: string[]) {
    this.args = args;
    this.registerOption(CLI_ARGUMENT_TAG, false);
    this.registerOption(CLI_ARGUMENT_HOST, false);
    this.registerOption(CLI_ARGUMENT_PORT, false);
    this.registerOption(CLI_ARGUMENT_APIKEYS, true);
  }

  addCustomOption(name: string, params?: CommonOptionParams): this {
    this.registerOption(name, false, params?.aliases);
    return this;
  }

  addCustomMultiOption(name: string, params?: CommonOptionParams): this {
    this.registerOption(name, true, params?.aliases);
    return this;
  }

  parse(): { [key: string]: any } {
    const parsed: { [key: string]: any } = {};

    for (let index = 0; index < this.args.length; index += 1) {
      const token = this.args[index];
      if (!token.startsWith('--')) {
        continue;
      }

      const name = this.resolveName(token.slice(2));
      const option = this.options.get(name);
      if (!option) {
        continue;
      }

      const next = this.args[index + 1];
      if (option.multiple) {
        const current = Array.isArray(parsed[name]) ? parsed[name] : [];
        if (next !== undefined && !next.startsWith('--')) {
          current.push(next);
          parsed[name] = current;
          index += 1;
        } else {
          parsed[name] = current;
        }
        continue;
      }

      if (next !== undefined && !next.startsWith('--')) {
        parsed[name] = next;
        index += 1;
      }
    }

    return parsed;
  }

  private registerOption(name: string, multiple: boolean, aliases?: string[]): void {
    this.options.set(name, { aliases: aliases ?? [], multiple });
    this.aliasToName.set(name, name);

    for (const alias of aliases ?? []) {
      this.aliasToName.set(alias, name);
    }
  }

  private resolveName(nameOrAlias: string): string {
    return this.aliasToName.get(nameOrAlias) ?? nameOrAlias;
  }
}
