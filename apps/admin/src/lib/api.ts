const KEY = 'tp_admin_token'

export const getToken = () => localStorage.getItem(KEY)
export const setToken = (t: string) => localStorage.setItem(KEY, t)
export const clearToken = () => localStorage.removeItem(KEY)

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message)
  }
}

/** 带鉴权的 JSON 请求；401 自动登出，403(PASSWORD_CHANGE_REQUIRED) 抛带 code 的 ApiError */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}`, ...init.headers },
  })
  if (res.status === 401) {
    clearToken()
    window.location.href = '/login'
    throw new ApiError(401, 'Unauthorized')
  }
  const body = (await res.json().catch(() => ({}))) as { message?: string; code?: string }
  if (!res.ok) throw new ApiError(res.status, body.message ?? `HTTP ${res.status}`, body.code)
  return body as T
}

/** 不触发 401 跳转的原始请求（登录/改密等场景） */
export async function apiRaw<T = unknown>(path: string, init: RequestInit = {}): Promise<{ status: number; body: T }> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}`, ...init.headers },
  })
  const body = (await res.json().catch(() => ({}))) as T
  return { status: res.status, body }
}
