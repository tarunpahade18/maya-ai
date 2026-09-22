export interface Env {
  AI: Ai;
  ChatAgent: DurableObjectNamespace;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return new Response(JSON.stringify({ status: 'ok' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (request.headers.get('Upgrade') === 'websocket') {
      const roomId = url.searchParams.get('room') || 'default';
      const id = env.ChatAgent.idFromName(roomId);
      const stub = env.ChatAgent.get(id);
      return stub.fetch(request);
    }

    return new Response(JSON.stringify({ error: 'Expected WebSocket connection' }), {
      status: 426,
      headers: { 'Content-Type': 'application/json' },
    });
  },
};
