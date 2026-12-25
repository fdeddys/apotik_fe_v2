// Cloudflare Pages Function: Server-side reverse proxy for /_proxy/*
// Runs on Cloudflare Edge (NOT in browser), hiding BACKEND_ORIGIN and injecting X-Origin-Secret.

export async function onRequest(context) {
  const { request, env, params } = context;

  const backendOrigin = (env.BACKEND_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!backendOrigin) {
    return new Response(
      JSON.stringify({ error: 'BACKEND_ORIGIN is not configured in Cloudflare Pages' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }

  const incomingUrl = new URL(request.url);
  const pathSegments = Array.isArray(params.path)
    ? params.path
    : params.path
      ? [params.path]
      : [];
  const targetPath = pathSegments.join('/');
  const targetUrl = `${backendOrigin}/${targetPath}${incomingUrl.search}`;

  const forwardHeaders = new Headers(request.headers);
  // Remove hop-by-hop / Cloudflare-internal headers so upstream Host matches Railway
  forwardHeaders.delete('host');
  forwardHeaders.delete('cf-connecting-ip');
  forwardHeaders.delete('cf-ipcountry');
  forwardHeaders.delete('cf-ray');
  forwardHeaders.delete('cf-visitor');
  forwardHeaders.delete('x-forwarded-proto');

  if (env.ORIGIN_SECRET) {
    forwardHeaders.set('X-Origin-Secret', env.ORIGIN_SECRET.trim());
  }

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const upstreamResponse = await fetch(targetUrl, {
    method: request.method,
    headers: forwardHeaders,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
  });

  const responseHeaders = new Headers(upstreamResponse.headers);
  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
