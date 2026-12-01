<template>
  <div class="app-shell">
    <!-- 左侧悬浮岛导航 -->
    <aside class="side card">
      <div class="brand-wordmark side-brand" @click="router.push('/timeline')" title="InterLinked">
        <span class="brand-full"><span class="brand-inter">Inter</span><span class="brand-linked">Linked</span></span>
        <span class="brand-short" aria-hidden="true"><span class="brand-inter">i</span><span class="brand-linked">L</span></span>
      </div>

      <nav class="side-nav-list" aria-label="主导航">
        <button class="nav-item" :class="{ on: isActive('/discover') }" @click="router.push('/discover')" title="发现">
          <el-icon><Compass /></el-icon>
          <span>发现</span>
        </button>

        <button class="nav-item" :class="{ on: isActive('/timeline') }" @click="router.push('/timeline')" title="动态">
          <el-icon><House /></el-icon>
          <span>动态</span>
        </button>

        <button class="nav-item" :class="{ on: isActive('/messages') }" @click="router.push('/messages')" title="消息">
          <el-icon><ChatDotRound /></el-icon>
          <span>消息</span>
        </button>

        <button class="nav-item" :class="{ on: isActive('/notifications') }" @click="router.push('/notifications')" title="通知">
          <el-icon><Bell /></el-icon>
          <span>通知</span>
          <span v-if="notificationStore.unreadCount > 0" class="nav-badge">
            {{ notificationStore.unreadCount > 99 ? '99+' : notificationStore.unreadCount }}
          </span>
        </button>

        <button class="nav-item" :class="{ on: isMyProfile }" @click="goMyProfile" title="我">
          <el-icon><User /></el-icon>
          <span>我</span>
        </button>
      </nav>

      <button class="ui-btn ui-btn-ink ui-btn-block publish-cta" type="button" @click="router.push('/publish')" title="发布动态">
        <el-icon><Plus /></el-icon>
        <span>发布动态</span>
      </button>

      <div class="side-footer">
        <button class="nav-item theme-toggle" type="button" @click="toggleTheme" :title="isDarkMode ? '切换浅色模式' : '切换深色模式'">
          <el-icon><Sunny v-if="isDarkMode" /><Moon v-else /></el-icon>
          <span>{{ isDarkMode ? '浅色模式' : '深色模式' }}</span>
        </button>

        <div class="side-user" @click="goMyProfile" title="个人主页">
          <el-avatar :size="38" :src="userStore.userInfo?.avatar || ''" class="side-avatar">
            {{ (userStore.userInfo?.nickname || userStore.userInfo?.username || 'U').charAt(0) }}
          </el-avatar>
          <div class="who">
            <b>{{ userStore.userInfo?.nickname || '未登录' }}</b>
            <span>@{{ userStore.userInfo?.username || 'guest' }}</span>
          </div>
          <button
            class="ui-icon-btn logout-btn"
            type="button"
            title="退出登录"
            aria-label="退出登录"
            @click.stop="confirmLogout"
          >
            <el-icon><SwitchButton /></el-icon>
          </button>
        </div>
      </div>
    </aside>

    <!-- 右侧主内容区 -->
    <main class="main-wrap">
      <!-- 顶部栏：页面标题 + 全局 Ctrl K 搜索 -->
      <header class="topbar">
        <h1 class="topbar-title">{{ pageTitle }}</h1>

        <div class="topbar-right">
          <div class="search-pill">
            <el-icon class="search-ic"><Search /></el-icon>
            <input
              ref="searchInputRef"
              v-model="searchKeyword"
              type="text"
              placeholder="搜索用户、动态"
              @keyup.enter="goGlobalSearch"
            />
            <button v-if="searchKeyword" class="search-clear" type="button" aria-label="清空搜索" @click="searchKeyword = ''">
              <el-icon><Close /></el-icon>
            </button>
            <kbd v-else>{{ shortcutHint }}</kbd>
          </div>

          <button
            class="ui-icon-btn mobile-theme-btn"
            type="button"
            :aria-label="isDarkMode ? '切换浅色模式' : '切换深色模式'"
            @click="toggleTheme"
          >
            <el-icon><Sunny v-if="isDarkMode" /><Moon v-else /></el-icon>
          </button>
        </div>
      </header>

      <section class="router-section">
        <router-view />
      </section>
    </main>

    <!-- 移动端底部毛玻璃 TabBar（桌面端隐藏） -->
    <nav class="tabbar" aria-label="移动端导航">
      <button :class="{ on: isActive('/discover') }" @click="router.push('/discover')">
        <el-icon><Compass /></el-icon>
        <span>发现</span>
      </button>
      <button :class="{ on: isActive('/timeline') }" @click="router.push('/timeline')">
        <el-icon><House /></el-icon>
        <span>动态</span>
      </button>
      <button :class="{ on: isActive('/messages') }" @click="router.push('/messages')">
        <el-icon><ChatDotRound /></el-icon>
        <span>消息</span>
      </button>
      <button :class="{ on: isActive('/notifications') }" @click="router.push('/notifications')">
        <el-icon><Bell /></el-icon>
        <span>通知</span>
        <span v-if="notificationStore.unreadCount > 0" class="tb">
          {{ notificationStore.unreadCount > 99 ? '99+' : notificationStore.unreadCount }}
        </span>
      </button>
      <button :class="{ on: isMyProfile }" @click="goMyProfile">
        <el-icon><User /></el-icon>
        <span>我</span>
      </button>
    </nav>

    <!-- 移动端悬浮发布按钮 -->
    <button
      v-if="!route.path.startsWith('/messages') && !route.path.startsWith('/publish')"
      class="fab"
      type="button"
      aria-label="发布动态"
      @click="router.push('/publish')"
    >
      <el-icon :size="24"><Plus /></el-icon>
    </button>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { useNotificationStore } from '../stores/notification'
import { notificationApi } from '../api'
import { ElMessageBox } from 'element-plus'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const notificationStore = useNotificationStore()

const searchKeyword = ref('')
const searchInputRef = ref(null)
const isDarkMode = ref(false)

const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || navigator.userAgent || '')
const shortcutHint = isMac ? '⌘K' : 'Ctrl K'

const isActive = (path) => route.path === path
const isMyProfile = computed(() => {
  if (!route.path.startsWith('/profile')) return false
  const myId = userStore.userInfo?.id
  return !myId || String(route.params.id) === String(myId)
})

const pageTitle = computed(() => {
  if (route.path.startsWith('/discover')) return '发现'
  if (route.path.startsWith('/timeline')) return '动态'
  if (route.path.startsWith('/messages')) return '消息'
  if (route.path.startsWith('/notifications')) return '通知'
  if (route.path.startsWith('/profile')) return '个人主页'
  if (route.path.startsWith('/publish')) return '发布动态'
  if (route.path.startsWith('/search_result')) return '搜索'
  if (route.path.startsWith('/feed/')) return '动态详情'
  if (route.path.startsWith('/ops')) return '运维面板'
  return 'InterLinked'
})

function applyDarkMode(enabled) {
  isDarkMode.value = enabled
  document.body.classList.toggle('dark', enabled)
  localStorage.setItem('theme', enabled ? 'dark' : 'light')
}

function toggleTheme() {
  applyDarkMode(!isDarkMode.value)
}

function goMyProfile() {
  const id = userStore.userInfo?.id
  if (id) {
    router.push(`/profile/${id}`)
  }
}

function goGlobalSearch() {
  const keyword = searchKeyword.value.trim()
  if (!keyword) {
    router.push('/search_result')
    return
  }
  router.push({ path: '/search_result', query: { keyword, type: 'users' } })
}

function confirmLogout() {
  ElMessageBox.confirm('确定退出登录吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(() => {
      userStore.logout()
      router.push('/login')
    })
    .catch(() => {})
}

function handleGlobalKeydown(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchInputRef.value?.focus()
    searchInputRef.value?.select()
  }
}

onMounted(async () => {
  const savedTheme = localStorage.getItem('theme')
  const shouldUseDark = savedTheme
    ? savedTheme === 'dark'
    : window.matchMedia('(prefers-color-scheme: dark)').matches
  applyDarkMode(shouldUseDark)
  window.addEventListener('keydown', handleGlobalKeydown)
  await refreshNotificationUnread()
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
})

watch(
  () => route.path,
  async (path) => {
    if (path === '/notifications') {
      return
    }
    await refreshNotificationUnread()
  }
)

watch(
  () => route.query.keyword,
  (kw) => {
    if (route.path === '/search_result' && typeof kw === 'string') {
      searchKeyword.value = kw
    }
  },
  { immediate: true }
)

async function refreshNotificationUnread() {
  try {
    const res = await notificationApi.getNotifications(1, 1)
    notificationStore.setUnreadCount(res.data.unread_count)
  } catch {
    notificationStore.setUnreadCount(0)
  }
}
</script>

<style scoped>
.app-shell {
  min-height: 100dvh;
  max-width: 1440px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  gap: 24px;
  padding: 20px;
}

/* ==================== 左侧悬浮岛导航 ==================== */
.side {
  position: sticky;
  top: 20px;
  height: calc(100dvh - 40px);
  padding: 22px 14px 14px;
  margin-bottom: 0;
  border-radius: var(--r-xl);
  display: flex;
  flex-direction: column;
}

.side-brand {
  font-size: 24px;
  padding: 4px 12px 22px;
  cursor: pointer;
}

.brand-short {
  display: none;
}

.side-nav-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  width: 100%;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 14px;
  height: 44px;
  border-radius: var(--r-pill);
  color: var(--text-secondary);
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  position: relative;
  text-align: left;
  transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
}

.nav-item .el-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.nav-item:hover {
  background: var(--surface-sunken);
  color: var(--text-primary);
}

.nav-item.on {
  background: var(--ink);
  color: var(--on-ink);
  font-weight: 600;
}

.nav-item.on:hover {
  color: var(--on-ink);
}

.nav-badge {
  margin-left: auto;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: var(--r-pill);
  background: var(--accent);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: grid;
  place-items: center;
}

.publish-cta {
  margin-top: 14px;
}

.side-footer {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
}

.theme-toggle {
  height: 40px;
  font-size: 14px;
}

.side-user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--r-md);
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease);
}

.side-user:hover {
  background: var(--surface-sunken);
}

.side-avatar {
  flex-shrink: 0;
  background: linear-gradient(135deg, #3a3a40 0%, #111113 100%);
  color: #fff;
  font-weight: 700;
}

.side-user .who {
  flex: 1;
  min-width: 0;
  line-height: 1.3;
}

.side-user .who b {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.side-user .who span {
  display: block;
  font-size: 12px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.logout-btn {
  width: 32px;
  height: 32px;
}

/* ==================== 右侧主区 & 顶栏 ==================== */
.main-wrap {
  min-width: 0;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
  min-height: 46px;
}

.topbar-title {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  flex-shrink: 0;
}

.topbar-right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  justify-content: flex-end;
  min-width: 0;
}

.search-pill {
  width: min(360px, 100%);
  height: 42px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 10px 0 15px;
  border-radius: var(--r-pill);
  background: var(--surface-raised);
  border: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-1);
  transition: border-color var(--dur-fast) var(--ease), box-shadow var(--dur-fast) var(--ease);
}

.search-pill:focus-within {
  border-color: var(--border-strong);
  box-shadow: var(--shadow-2);
}

.search-ic {
  color: var(--text-tertiary);
  font-size: 16px;
  flex-shrink: 0;
}

.search-pill input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  font-size: 14px;
}

.search-pill input::placeholder {
  color: var(--text-tertiary);
}

.search-pill kbd {
  font-family: inherit;
  font-size: 11px;
  color: var(--text-tertiary);
  padding: 2px 7px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  flex-shrink: 0;
}

.search-clear {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 50%;
  background: var(--surface-sunken);
  color: var(--text-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.mobile-theme-btn {
  display: none;
}

.router-section {
  min-width: 0;
}

/* 移动端元素桌面隐藏 */
.tabbar,
.fab {
  display: none;
}

/* ==================== 中屏折叠为图标栏（≤1180px） ==================== */
@media (max-width: 1180px) {
  .app-shell {
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 18px;
  }

  .side {
    padding: 20px 10px 14px;
    align-items: center;
  }

  .side-brand {
    padding: 4px 0 20px;
  }

  .brand-full {
    display: none;
  }

  .brand-short {
    display: inline;
    font-size: 24px;
  }

  .side-nav-list {
    align-items: center;
  }

  .nav-item {
    width: 48px;
    height: 48px;
    padding: 0;
    justify-content: center;
  }

  .nav-item span:not(.nav-badge),
  .publish-cta span,
  .side-user .who,
  .side-user .logout-btn {
    display: none;
  }

  .nav-badge {
    position: absolute;
    top: 4px;
    right: 2px;
    min-width: 18px;
    height: 18px;
    font-size: 10px;
    padding: 0 4px;
  }

  .publish-cta {
    width: 48px;
    height: 48px;
    padding: 0;
  }

  .side-footer {
    align-items: center;
    width: 100%;
  }

  .side-user {
    padding: 4px;
    justify-content: center;
  }
}

/* ==================== 移动端（≤860px） ==================== */
@media (max-width: 860px) {
  .app-shell {
    grid-template-columns: 1fr;
    gap: 0;
    padding: 12px 12px calc(68px + env(safe-area-inset-bottom, 0px) + 14px);
  }

  .side {
    display: none;
  }

  .topbar {
    margin-bottom: 12px;
    gap: 10px;
  }

  .topbar-title {
    font-size: 20px;
  }

  .search-pill {
    width: 100%;
    max-width: 240px;
    height: 38px;
    padding: 0 10px 0 12px;
  }

  .search-pill kbd {
    display: none;
  }

  .mobile-theme-btn {
    display: inline-grid;
  }

  .tabbar {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    position: fixed;
    inset: auto 0 0 0;
    z-index: 100;
    height: calc(60px + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px);
    background: color-mix(in srgb, var(--surface-raised) 88%, transparent);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-top: 1px solid var(--border-subtle);
  }

  .tabbar button {
    border: 0;
    background: transparent;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    font-family: inherit;
    font-size: 11px;
    color: var(--text-tertiary);
    position: relative;
    cursor: pointer;
    transition: color var(--dur-fast) var(--ease);
  }

  .tabbar button .el-icon {
    font-size: 21px;
  }

  .tabbar button.on {
    color: var(--text-primary);
    font-weight: 600;
  }

  .tabbar .tb {
    position: absolute;
    top: 6px;
    left: calc(50% + 6px);
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: 8px;
    background: var(--accent);
    color: #fff;
    font-size: 10px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }

  .fab {
    display: grid;
    place-items: center;
    position: fixed;
    right: 16px;
    bottom: calc(60px + env(safe-area-inset-bottom, 0px) + 16px);
    z-index: 101;
    width: 54px;
    height: 54px;
    border: 0;
    border-radius: 50%;
    background: var(--ink);
    color: var(--on-ink);
    cursor: pointer;
    box-shadow: var(--shadow-3);
    transition: transform var(--dur-fast) var(--ease);
  }

  .fab:active {
    transform: scale(0.94);
  }
}
</style>
