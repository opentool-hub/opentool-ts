export class RegisterInfo {
    file: string;
    host: string;
    port: number;
    prefix: string;
    pid: number;
    apiKeys?: string[];

    constructor(file: string, host: string, port: number, prefix: string, pid: number, apiKeys?: string[]) {
        this.file = file;
        this.host = host;
        this.port = port;
        this.prefix = prefix;
        this.pid = pid;
        this.apiKeys = apiKeys;
    }

    toJson(): any {
        return {
            file: this.file,
            host: this.host,
            port: this.port,
            prefix: this.prefix,
            pid: this.pid,
            apiKeys: this.apiKeys,
        };
    }
}

export class RegisterResult {
    id: string;
    error?: string;

    constructor(id: string, error?: string) {
        this.id = id;
        this.error = error;
    }

    static fromJson(json: any): RegisterResult {
        return new RegisterResult(json.id, json.error);
    }
}