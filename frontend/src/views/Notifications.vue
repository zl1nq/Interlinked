<template>
  <div class="notif-wrap">
    <!-- 顶部分段切换 + 操作按钮 -->
    <div class="notif-tools">
      <div class="ui-seg" role="tablist">
        <button type="button" :class="{ on: activeTab === 'all' }" @click="activeTab = 'all'">全部</button>
        <button type="button" :class="{ on: activeTab === 'like' }" @click="activeTab = 'like'">点赞</button>
        <button type="button" :class="{ on: activeTab === 'comment' }" @click="activeTab = 'comment'">评论</button>
        <button type="button" :class="{ on: activeTab === 'follow' }" @click="activeTab = 'follow'">关注</button>
      </div>

      <div class="tool-actions">
        <button class="ui-btn ui-btn-ghost ui-btn-sm" type="button" @click="markAllRead">
          <el-icon><Check /></el-icon>
          <span>全部已读</span>
        </button>
        <button class="ui-btn ui-btn-ghost ui-btn-sm" type="button" :disabled="clearing" @click="clearRead">
          <el-icon><Delete /></el-icon>
          <span>{{ clearing ? '清理中…' : '清空已读' }}</span>
        </button>
      </div>
    </div>

    <!-- 骨架屏 -->
    <div v-if="loading" class="card notif-group">
      <div v-for="i in 4" :key="i" class="sk-row">
        <div class="ui-sk" style="width: 44px; height: 44px; border-radius: 50%; flex-shrink: 0"></div>
        <div style="flex: 1">
          <div class="ui-sk" style="width: 65%; height: 13px"></div>
          <div class="ui-sk" style="width: 30%; height: 11px; margin-top: 8px"></div>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else-if="groupedNotifs.length === 0" class="card empty-box">
      <div class="empty-ic">
        <el-icon><Bell /></el-icon>
      </div>
      <h4>暂时没有这类通知</h4>
      <p>多发动态、多互动，通知就会出现在这里</p>
      <button class="ui-btn ui-btn-ink ui-btn-sm" type="button" @click="router.push('/discover')">去发现</button>
    </div>

    <!-- 按时间分组（今天 / 本周 / 更早） -->
    <template v-else>
      <section v-for="group in groupedNotifs" :key="group.label" class="card notif-group">
        <h4>{{ group.label }}</h4>

        <article
          v-for="n in group.items"
          :key="n.id"
          class="notif"
          :class="{ read: n.is_read }"
          @click="openTarget(n)"
        >
          <span class="unread-dot" aria-hidden="true"></span>

          <div class="av-box" @click.stop="goProfile(n.actor?.id)">
            <el-avatar :size="44" :src="n.actor?.avatar || ''" class="n-avatar">
              {{ (n.actor?.nickname || n.actor?.username || 'U').charAt(0) }}
            </el-avatar>
            <span class="badge-ic" :class="badgeKind(n.type)">
              <el-icon v-if="n.type === 'like'"><StarFilled /></el-icon>
              <el-icon v-else-if="n.type === 'follow'"><UserFilled /></el-icon>
              <el-icon v-else><ChatDotRound /></el-icon>
            </span>
          </div>

          <div class="t">
            <p>
              <b class="actor-name" @click.stop="goProfile(n.actor?.id)">
                {{ n.actor?.nickname || n.actor?.username || '用户' }}
              </b>
              {{ headlineText(n) }}
            </p>
            <div v-if="excerptText(n)" class="ex">{{ excerptText(n) }}</div>
            <span class="n-time">{{ formatTime(n.created_at) }}</span>
          </div>

          <button
            class="ui-icon-btn del-btn"
            type="button"
            aria-label="删除通知"
            title="删除通知"
            @click.stop="handleDelete(n)"
          >
            <el-icon><Delete /></el-icon>
          </button>
        </article>
      </section>

      <div v-if="hasMore" class="load-more">
        <button class="ui-btn ui-btn-ghost ui-btn-sm" type="button" :disabled="loadingMore" @click="loadMore">
          {{ loadingMore ? '加载中…' : '加载更多' }}
        </button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { notificationApi } from '../api'
import { useNotificationStore } from '../stores/notification'

const router = useRouter()
const notificationStore = useNotificationStore()

const list = ref([])
const page = ref(1)
const pageSize = 20
const hasMore = ref(false)
const loading = ref(false)
const loadingMore = ref(false)
const clearing = ref(false)
const activeTab = ref('all')

const filteredList = computed(() => {
  if (activeTab.value === 'all') return list.value
  if (activeTab.value === 'like') return list.value.filter((n) => n.type === 'like')
  if (activeTab.value === 'comment') return list.value.filter((n) => n.type === 'comment' || n.type === 'reply')
  if (activeTab.value === 'follow') return list.value.filter((n) => n.type === 'follow')
  return list.value
})

const groupedNotifs = computed(() => {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const weekStart = todayStart - 6 * 24 * 60 * 60 * 1000

  const buckets = [
    { label: '今天', items: [] },
    { label: '本周', items: [] },
    { label: '更早', items: [] },
  ]

  for (const n of filteredList.value) {
    const ts = new Date(n.created_at).getTime()
    if (!Number.isNaN(ts) && ts >= todayStart) {
      buckets[0].items.push(n)
    } else if (!Number.isNaN(ts) && ts >= weekStart) {
      buckets[1].items.push(n)
    } else {
      buckets[2].items.push(n)
    }
  }

  return buckets.filter((b) => b.items.length > 0)
})

onMounted(() => {
  loadNotifications(true)
})

async function loadNotifications(reset = false) {
  if (reset) {
    page.value = 1
    list.value = []
  }
  loading.value = reset
  loadingMore.value = !reset
  try {
    const res = await notificationApi.getNotifications(page.value, pageSize)
    const rows = res.data.list || []
    list.value = page.value === 1 ? rows : [...list.value, ...rows]
    hasMore.value = !!res.data.has_more
    if (res.data.unread_count !== undefined) {
      notificationStore.setUnreadCount(res.data.unread_count)
    }
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

async function loadMore() {
  if (!hasMore.value || loadingMore.value) return
  page.value += 1
  await loadNotifications(false)
}

async function markAllRead() {
  try {
    await notificationApi.markAllRead()
    list.value = list.value.map((n) => ({ ...n, is_read: true }))
    notificationStore.setUnreadCount(0)
    ElMessage.success('已全部标为已读')
  } catch {
    // handled by interceptor
  }
}

async function handleDelete(n) {
  try {
    const res = await notificationApi.deleteNotification(n.id)
    list.value = list.value.filter((item) => item.id !== n.id)
    if (res.data?.unread_count !== undefined) {
      notificationStore.setUnreadCount(res.data.unread_count)
    }
    ElMessage.success('通知已删除')
  } catch {
    // handled by interceptor
  }
}

async function clearRead() {
  clearing.value = true
  try {
    const res = await notificationApi.clearReadNotifications()
    const count = Number(res.data?.deleted_count) || 0
    if (count === 0) {
      ElMessage.info('暂无可清理的已读通知')
      return
    }
    ElMessage.success(`已清理 ${count} 条已读通知`)
    await loadNotifications(true)
  } catch {
    // handled by interceptor
  } finally {
    clearing.value = false
  }
}

function badgeKind(type) {
  if (type === 'like') return 'like'
  if (type === 'follow') return 'fol'
  return 'cmt'
}

function headlineText(n) {
  if (n.type === 'like') return '赞了你的动态'
  if (n.type === 'comment') return '评论了你的动态'
  if (n.type === 'reply') return '回复了你的评论'
  if (n.type === 'follow') return '关注了你'
  return n.content || '与你产生了互动'
}

function excerptText(n) {
  if (n.type === 'comment' && n.content) {
    const prefix = '评论了你的动态: '
    if (n.content.startsWith(prefix)) {
      return n.content.slice(prefix.length)
    }
  }
  return ''
}

function openTarget(n) {
  if (n.type === 'follow' && n.actor?.id) {
    router.push(`/profile/${n.actor.id}`)
    return
  }
  if (n.target_id) {
    router.push(`/feed/${n.target_id}`)
  }
}

function goProfile(userId) {
  if (!userId) return
  router.push(`/profile/${userId}`)
}

function formatTime(timeStr) {
  if (!timeStr) return ''
  const d = new Date(timeStr)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const diff = Math.floor((now - d) / 1000)
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<style scoped>
.notif-wrap {
  max-width: 720px;
  margin: 0 auto;
}

.notif-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.tool-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.notif-group {
  padding: 6px;
  margin-bottom: 14px;
}

.notif-group h4 {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-tertiary);
  padding: 10px 12px 6px;
}

.sk-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
}

.notif {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 12px 12px 16px;
  border-radius: var(--r-md);
  position: relative;
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease);
}

.notif:not(.read) {
  background: color-mix(in srgb, var(--accent-soft) 45%, transparent);
}

.notif:hover {
  background: var(--surface-base);
}

.unread-dot {
  position: absolute;
  left: 5px;
  top: 30px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
}

.notif.read .unread-dot {
  display: none;
}

.av-box {
  position: relative;
  flex-shrink: 0;
}

.n-avatar {
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-weight: 700;
}

.badge-ic {
  position: absolute;
  right: -3px;
  bottom: -2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 11px;
  color: #fff;
  border: 2px solid var(--surface-raised);
}

.badge-ic.like {
  background: var(--accent);
}

.badge-ic.cmt {
  background: var(--brand-linked);
}

.badge-ic.fol {
  background: var(--ink);
  color: var(--on-ink);
}

.notif .t {
  flex: 1;
  min-width: 0;
}

.notif .t p {
  font-size: 14px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.actor-name {
  font-weight: 700;
  color: var(--text-primary);
  margin-right: 4px;
}

.actor-name:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.notif .ex {
  font-size: 13px;
  color: var(--text-secondary);
  margin-top: 6px;
  padding-left: 10px;
  border-left: 2px solid var(--border-strong);
  word-break: break-word;
}

.n-time {
  display: block;
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: 4px;
}

.del-btn {
  width: 30px;
  height: 30px;
  opacity: 0.45;
  align-self: center;
}

.notif:hover .del-btn {
  opacity: 1;
}

.del-btn:hover {
  color: var(--accent);
  background: var(--accent-soft);
}

.empty-box {
  text-align: center;
  padding: 56px 24px;
}

.empty-ic {
  width: 60px;
  height: 60px;
  margin: 0 auto 14px;
  border-radius: 50%;
  background: var(--surface-sunken);
  display: grid;
  place-items: center;
  font-size: 26px;
  color: var(--text-tertiary);
}

.empty-box h4 {
  font-size: 16px;
  font-weight: 700;
}

.empty-box p {
  color: var(--text-tertiary);
  margin: 6px 0 16px;
}

.load-more {
  text-align: center;
  padding: 8px 0 28px;
}
</style>
