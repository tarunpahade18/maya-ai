export interface Env {
  VRM_BUCKET: R2Bucket;
  ALLOWED_ORIGINS?: string;
}

const ALLOWED_FILE_RE = /^[\w()\s\-][\w()\s\/.\-]*\.(vrm|vroid|glb|gltf|vrma)$/i;

function corsHeaders(origin: string | null, allowedOrigins: string): Record<string, string> {
  const allowed = resolveOrigin(origin, allowedOrigins);
  return {
    'Access-Control-Allow-Origin': allowed || '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range, Content-Type, Accept',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, ETag, Cache-Control',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function resolveOrigin(requestOrigin: string | null, allowedOrigins: string): string | null {
  if (!requestOrigin) return null;
  const whitelist = allowedOrigins.split(',').map((s) => s.trim()).filter(Boolean);
  if (whitelist.length === 0) return requestOrigin;
  return whitelist.includes(requestOrigin) ? requestOrigin : null;
}

function parseRange(rangeHeader: string): { offset: number; end: number } | null {
  const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
  if (!match) return null;
  const offset = match[1] ? parseInt(match[1], 10) : 0;
  const end = match[2] ? parseInt(match[2], 10) : undefined;
  return { offset, end: end ?? Infinity };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const allowedOrigins = env.ALLOWED_ORIGINS || '*';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request.headers.get('Origin'), allowedOrigins),
      });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const key = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    if (!key || key.includes('..') || !ALLOWED_FILE_RE.test(key)) {
      return new Response(JSON.stringify({ error: 'Invalid file path' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders(request.headers.get('Origin'), allowedOrigins) },
      });
    }

    const rangeHeader = request.headers.get('Range');
    const range = rangeHeader ? parseRange(rangeHeader) : null;

    const object = await env.VRM_BUCKET.get(key, range ? { range } : undefined);
    if (!object) {
      return new Response(JSON.stringify({ error: 'File not found', key }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders(request.headers.get('Origin'), allowedOrigins) },
      });
    }

    const contentType = key.endsWith('.vrm') || key.endsWith('.vroid')
      ? 'model/gltf-binary'
      : key.endsWith('.glb')
        ? 'model/gltf-binary+json'
        : object.httpMetadata?.contentType ?? 'application/octet-stream';

    const headers: Record<string, string> = {
      ...corsHeaders(request.headers.get('Origin'), allowedOrigins),
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400, immutable',
      ETag: object.httpEtag,
    };

    if (object.range) {
      headers['Content-Range'] = `bytes ${object.range.offset}-${object.range.end}/${object.size}`;
      headers['Accept-Ranges'] = 'bytes';
      headers['Content-Length'] = String(object.range.end - object.range.offset + 1);
      return new Response(request.method === 'HEAD' ? null : object.body, {
        status: 206,
        headers,
      });
    }

    headers['Content-Length'] = String(object.size);
    headers['Accept-Ranges'] = 'bytes';

    return new Response(request.method === 'HEAD' ? null : object.body, {
      status: 200,
      headers,
    });
  },
};
