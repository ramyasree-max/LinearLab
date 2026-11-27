const API = import.meta.env.VITE_API_URL || '';

async function request(path, body) {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || 'Something went wrong.');
  }

  return data;
}

export const solveMatrix = (body) =>
  request('/api/matrix/solve', body);

export const solveVector = (body) =>
  request('/api/vector/solve', body);

export const transformVector = (body) =>
  request('/api/transform', body);

export const API_URL = API;
