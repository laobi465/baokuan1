'use client'

const KEY = 'tp_token'

export function getToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(KEY)
}
export function setToken(t: string) {
  localStorage.setItem(KEY, t)
}
export function clearToken() {
  localStorage.removeItem(KEY)
}
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}`, ...init.headers },
  })
}
