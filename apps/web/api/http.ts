import { z } from 'zod';
export function json(value: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'private, no-store', ...headers },
  });
}

export async function readBody<T>(request: Request, schema: z.ZodType<T>, maxBytes: number) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
    return { error: json({ error: 'Expected JSON.' }, 415) } as const;
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes)
    return { error: json({ error: 'Body too large.' }, 413) } as const;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body) > maxBytes)
      return { error: json({ error: 'Body too large.' }, 413) } as const;
    const parsed = schema.safeParse(JSON.parse(body));
    if (parsed.success) return { data: parsed.data } as const;
  } catch {
    /* The response deliberately reports only the input boundary. */
  }
  return { error: json({ error: 'Invalid request.' }, 400) } as const;
}
