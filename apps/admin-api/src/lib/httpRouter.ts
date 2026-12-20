import { IncomingMessage, ServerResponse } from 'node:http';
import { getAdminEnv } from '../config/env';

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface AdminUserContext {
  userId: string;
  email: string;
  role: 'super_admin' | 'operator';
}

export interface RouteContext {
  req: IncomingMessage;
  res: ServerResponse;
  method: string;
  pathname: string;
  query: URLSearchParams;
  params: Record<string, string>;
  body: unknown;
  adminUser?: AdminUserContext;
}

export type RouteHandler = (ctx: RouteContext) => Promise<void> | void;
export type MiddlewareHandler = (ctx: RouteContext) => Promise<void> | void;

interface RegisteredRoute {
  method: string;
  segments: string[];
  handler: RouteHandler;
}

const MAX_JSON_BYTES = 1024 * 1024; // 1 MB

function matchPath(patternSegments: string[], actualSegments: string[]): Record<string, string> | null {
  if (patternSegments.length !== actualSegments.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patternSegments.length; i += 1) {
    const p = patternSegments[i];
    const a = actualSegments[i];
    if (p.startsWith(':')) {
      params[p.slice(1)] = decodeURIComponent(a);
    } else if (p !== a) {
      return null;
    }
  }
  return params;
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return undefined;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_JSON_BYTES) {
      throw new HttpError(413, 'Payload vượt quá giới hạn 1 MB.');
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Body JSON không hợp lệ.');
  }
}

export function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export function createHttpRouter() {
  const middlewares: MiddlewareHandler[] = [];
  const routes: RegisteredRoute[] = [];

  const register = (method: string, path: string, handler: RouteHandler) => {
    routes.push({
      method: method.toUpperCase(),
      segments: path.split('/').filter(Boolean),
      handler,
    });
  };

  const applyCorsAndSecurityHeaders = (req: IncomingMessage, res: ServerResponse) => {
    const origin = req.headers.origin;
    const { allowedOrigins } = getAdminEnv();
    if (origin && (allowedOrigins.includes('*') || allowedOrigins.includes(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
  };

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    applyCorsAndSecurityHeaders(req, res);
    const method = (req.method ?? 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    try {
      const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
      const actualSegments = parsedUrl.pathname.split('/').filter(Boolean);
      const matched = routes.find((r) => r.method === method && matchPath(r.segments, actualSegments) !== null);

      if (!matched) {
        sendJson(res, 404, { error: 'Không tìm thấy API endpoint.' });
        return;
      }

      const params = matchPath(matched.segments, actualSegments) ?? {};
      const body = await readJsonBody(req);
      const ctx: RouteContext = {
        req,
        res,
        method,
        pathname: parsedUrl.pathname,
        query: parsedUrl.searchParams,
        params,
        body,
      };

      for (const mw of middlewares) {
        await mw(ctx);
        if (res.writableEnded) return;
      }

      await matched.handler(ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : 'Lỗi máy chủ nội bộ.';
      sendJson(res, 500, { error: message });
    }
  };

  return {
    use: (mw: MiddlewareHandler) => middlewares.push(mw),
    get: (path: string, handler: RouteHandler) => register('GET', path, handler),
    post: (path: string, handler: RouteHandler) => register('POST', path, handler),
    patch: (path: string, handler: RouteHandler) => register('PATCH', path, handler),
    delete: (path: string, handler: RouteHandler) => register('DELETE', path, handler),
    handle,
  };
}
