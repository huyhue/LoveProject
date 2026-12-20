declare const process: {
  env: Record<string, string | undefined>;
  argv: string[];
  platform: string;
  loadEnvFile?: (path?: string) => void;
  exit(code?: number): never;
};

declare class Buffer extends Uint8Array {
  static from(data: string | Uint8Array, encoding?: string): Buffer;
  static concat(list: readonly Uint8Array[]): Buffer;
  static isBuffer(obj: unknown): obj is Buffer;
  toString(encoding?: string): string;
}

declare module 'node:http' {
  export interface IncomingMessage extends AsyncIterable<Buffer | string> {
    url?: string;
    method?: string;
    headers: Record<string, string | string[] | undefined> & {
      origin?: string;
      authorization?: string;
    };
  }
  export interface ServerResponse {
    statusCode: number;
    headersSent: boolean;
    writableEnded: boolean;
    setHeader(name: string, value: string): void;
    end(chunk?: string | Uint8Array): void;
  }
  export interface Server {
    listen(port: number, cb?: () => void): void;
    close(cb?: () => void): void;
  }
  export function createServer(
    listener: (req: IncomingMessage, res: ServerResponse) => void,
  ): Server;
}

declare module 'node:crypto' {
  export interface Hash {
    update(data: string | Uint8Array): Hash;
    digest(encoding: 'hex' | 'base64'): string;
  }
  export function createHash(algorithm: string): Hash;
}

declare module 'node:fs' {
  export function existsSync(path: string): boolean;
}

declare module 'node:path' {
  export function dirname(path: string): string;
  export function resolve(...paths: string[]): string;
}

declare module 'node:url' {
  export function fileURLToPath(url: string): string;
  export function pathToFileURL(path: string): URL;
}
