
const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

async function request(path, body) {
  let response;

  try {
    response = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000)
    });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new Error('Request timed out. Check your backend.');
    }

    throw new Error(
      `Cannot reach backend at ${API}. Check the backend URL and server.`
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = data.detail;

    throw new Error(
      Array.isArray(detail)
        ? detail.map(item => item.msg).join(', ')
        : detail || `Request failed (${response.status}).`
    );
  }

  return data;
}

export const solveMatrix = body =>
  request('/api/matrix/solve', body);

export const solveVector = body =>
  request('/api/vector/solve', body);

export const transformVector = body =>
  request('/api/transform', body);

export async function checkHealth() {
  let response;

  try {
    response = await fetch(`${API}/api/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000)
    });
  } catch {
    throw new Error('Backend is unreachable.');
  }

  if (!response.ok) {
    throw new Error('Backend health check failed.');
  }

  return response.json();
}

export const API_URL = API;
