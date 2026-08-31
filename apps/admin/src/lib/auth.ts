const MUST_CHANGE_KEY = 'tp_must_change'

export const mustChange = () => localStorage.getItem(MUST_CHANGE_KEY) === '1'
export const setMustChange = (b: boolean) => localStorage.setItem(MUST_CHANGE_KEY, b ? '1' : '0')
export const clearMustChange = () => localStorage.removeItem(MUST_CHANGE_KEY)

export function logout() {
  localStorage.removeItem('tp_admin_token')
  clearMustChange()
  window.location.href = '/login'
}

const VERSION_KEY = 'tp_admin_version'

export const getVersion = () => localStorage.getItem(VERSION_KEY)
export const setVersion = (v: string) => localStorage.setItem(VERSION_KEY, v)
