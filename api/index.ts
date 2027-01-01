import type { IncomingMessage, ServerResponse } from 'node:http';
import app from '../server/app';

// Vercel sends all API routes to one Express function.
export default function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const route = url.searchParams.get('__sweety_route');
  // Vercel may add both rewrite parameters to the URL and pre-parsed query.
  url.searchParams.delete('__sweety_route');
  url.searchParams.delete('path');
  if (url.pathname === '/api/index' && route) {
    url.pathname = '/api/' + route.replace(/^\/+/, '');
  }
  req.url = url.pathname + url.search;
  // Express 5 must parse our normalized URL rather than Vercel’s cached query.
  const runtimeRequest = req as IncomingMessage & { query?: unknown; _parsedUrl?: unknown };
  const queryDescriptor = Object.getOwnPropertyDescriptor(runtimeRequest, 'query');
  if (queryDescriptor?.configurable) delete runtimeRequest.query;
  if (Object.getOwnPropertyDescriptor(runtimeRequest, '_parsedUrl')?.configurable) delete runtimeRequest._parsedUrl;
  return app(req as any, res as any);
}
