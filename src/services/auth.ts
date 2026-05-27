const DEFAULT_API_URL = 'https://api.uniollm.com';

function getApiUrl(): string {
  return localStorage.getItem('apiBaseUrl') || DEFAULT_API_URL;
}

export interface LoginResponse {
  token: string;
  user: {
    id: string;
    email: string;
    tier?: string;
  };
  requires_2fa?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  tier?: string;
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const res = await fetch(`${getApiUrl()}/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Login failed' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function register(email: string, password: string): Promise<void> {
  const res = await fetch(`${getApiUrl()}/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Registration failed' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
}

export async function getProfile(token: string): Promise<UserProfile> {
  const res = await fetch(`${getApiUrl()}/v1/auth/profile`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to get profile');
  return res.json();
}
