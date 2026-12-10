import {
  handlePreflight,
  isOriginAllowed,
  jsonResponse,
  readBoundedJsonBody,
} from '../../server-core/httpAdapter';
import {
  parseScoreValidationPayload,
  validateGameRun,
} from '../../server-core/scoreValidator';

export default async function handler(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return handlePreflight(request);
  }

  const origin = request.headers.get('origin');
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse(403, { error: 'Origin not allowed.' }, null);
  }

  if (request.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' }, origin);
  }

  const bodyResult = await readBoundedJsonBody(request);
  if (bodyResult.ok === false) {
    return jsonResponse(bodyResult.status, { error: bodyResult.error }, origin);
  }

  const parsed = parseScoreValidationPayload(bodyResult.data);
  if (parsed.ok === false) {
    return jsonResponse(400, { error: parsed.error }, origin);
  }

  const result = validateGameRun(parsed.data);
  return jsonResponse(result.valid ? 200 : 422, result, origin);
}
