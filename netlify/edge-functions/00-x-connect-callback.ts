export default async function(request: Request, context: { next(): Promise<Response> }) {
  const url = new URL(request.url);
  if (url.hostname !== 'trrb.net' || !url.searchParams.get('state')?.startsWith('trrbx-')) return context.next();
  const target = new URL('/.netlify/functions/x-connect', url.origin);
  for (const name of ['code','state','error']) {
    const value = url.searchParams.get(name);
    if (value) target.searchParams.set(name, value);
  }
  return new Response(null, {status: 303, headers: {Location: target.href, 'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}

export const config = { path: "/" };
