import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi, userApi } from '../api'
import {
    clearAuthStorage,
    getAuthToken,
    getAuthUser,
    setAuthStorage,
    updateStoredUser,
} from '../utils/authStorage'

export const useUserStore = defineStore('user', () => {
    const token = ref(getAuthToken())
    const userInfo = ref(getAuthUser())

    const isLoggedIn = computed(() => !!token.value)

    async function login(username, password, remember = true) {
        const res = await authApi.login({ username, password })
        token.value = res.data.token
        userInfo.value = res.data.user
        setAuthStorage(res.data.token, res.data.user, remember)
        return res
    }

    // 邮箱验证后提交资料建号，成功即自动登录
    async function register(data) {
        const res = await authApi.register(data)
        token.value = res.data.token
        userInfo.value = res.data.user
        setAuthStorage(res.data.token, res.data.user, true)
        return res
    }

    function setUserInfo(user) {
        userInfo.value = user
        updateStoredUser(user)
    }

    function logout() {
        token.value = ''
        userInfo.value = null
        clearAuthStorage()
    }

    async function fetchCurrentUser() {
        try {
            const res = await userApi.getCurrentUser()
            setUserInfo(res.data)
        } catch (e) {
            logout()
        }
    }

    return {
        token,
        userInfo,
        isLoggedIn,
        login,
        register,
        setUserInfo,
        logout,
        fetchCurrentUser,
    }
})
