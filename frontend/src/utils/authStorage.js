// 统一管理登录态存储：支持「7天内自动登录」（localStorage）与会话级登录（sessionStorage）
const TOKEN_KEY = 'token'
const USER_KEY = 'user'
const REMEMBER_UNTIL_KEY = 'auth_remember_until'
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

function isRememberExpired() {
    const until = Number(localStorage.getItem(REMEMBER_UNTIL_KEY) || 0)
    return until > 0 && Date.now() > until
}

export function getAuthToken() {
    const sessionToken = sessionStorage.getItem(TOKEN_KEY)
    if (sessionToken) return sessionToken

    if (isRememberExpired()) {
        clearAuthStorage()
        return ''
    }
    return localStorage.getItem(TOKEN_KEY) || ''
}

export function getAuthUser() {
    const raw = sessionStorage.getItem(USER_KEY) || (!isRememberExpired() ? localStorage.getItem(USER_KEY) : null)
    if (!raw) return null
    try {
        return JSON.parse(raw)
    } catch {
        return null
    }
}

export function setAuthStorage(token, user, remember = false) {
    clearAuthStorage()
    const target = remember ? localStorage : sessionStorage
    if (token) target.setItem(TOKEN_KEY, token)
    if (user) target.setItem(USER_KEY, JSON.stringify(user))
    if (remember) {
        localStorage.setItem(REMEMBER_UNTIL_KEY, String(Date.now() + SEVEN_DAYS_MS))
    }
}

export function updateStoredUser(user) {
    if (!user) return
    const serialized = JSON.stringify(user)
    if (sessionStorage.getItem(TOKEN_KEY)) {
        sessionStorage.setItem(USER_KEY, serialized)
    }
    if (localStorage.getItem(TOKEN_KEY)) {
        localStorage.setItem(USER_KEY, serialized)
    }
}

export function clearAuthStorage() {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(USER_KEY)
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(REMEMBER_UNTIL_KEY)
}
