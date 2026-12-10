import { getServerDailyChallenge } from '../../server-core/dailySeed';
import { handlePreflight, jsonResponse } from '../../server-core/httpAdapter';

export default async function handler(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return handlePreflight(request);
  }

  const origin = request.headers.get('origin');
  if (request.method !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed.' }, origin);
  }

  return jsonResponse(200, getServerDailyChallenge(), origin);
}
