const ALLOWED_METHODS = ['POST'] as const;
const ALLOWED_HEADERS = [
  'authorization',
  'x-client-info',
  'apikey',
  'content-type',
] as const;

export function parseAllowedOrigins(value: string | undefined): string[] {
  if (!value) {
    return [];
  }

  return [
    ...new Set(
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0 && origin !== '*'),
    ),
  ];
}

export function corsHeadersForRequest(
  request: Request,
  allowedOrigins: readonly string[],
): Record<string, string> {
  const origin = request.headers.get('Origin');
  const headers: Record<string, string> = {
    Vary: 'Origin',
  };

  if (origin && allowedOrigins.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

function requestedHeadersAreAllowed(request: Request): boolean {
  const requested = request.headers.get('Access-Control-Request-Headers');
  if (!requested) {
    return true;
  }

  return requested
    .split(',')
    .map((header) => header.trim().toLowerCase())
    .every((header) => ALLOWED_HEADERS.includes(header as never));
}

export function handleCorsPreflight(
  request: Request,
  allowedOrigins: readonly string[],
): Response {
  const origin = request.headers.get('Origin');
  const requestedMethod = request.headers.get(
    'Access-Control-Request-Method',
  );
  const allowed =
    origin !== null &&
    allowedOrigins.includes(origin) &&
    ALLOWED_METHODS.includes(requestedMethod as never) &&
    requestedHeadersAreAllowed(request);

  if (!allowed) {
    return Response.json(
      { error: { code: 'forbidden', message: 'Request is not allowed.' } },
      { status: 403, headers: { Vary: 'Origin' } },
    );
  }

  return new Response(null, {
    status: 204,
    headers: {
      ...corsHeadersForRequest(request, allowedOrigins),
      'Access-Control-Allow-Methods': ALLOWED_METHODS.join(', '),
      'Access-Control-Allow-Headers': ALLOWED_HEADERS.join(', '),
      'Access-Control-Max-Age': '600',
    },
  });
}
