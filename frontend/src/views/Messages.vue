<template>
  <div class="card chat" :class="{ open: isNarrowScreen && !!selectedTargetId }">
    <!-- 左侧会话列表 -->
    <section class="conv-list">
      <div class="hd">
        <div class="conv-search">
          <el-icon><Search /></el-icon>
          <input v-model="convKeyword" type="text" placeholder="搜索会话" />
          <button v-if="convKeyword" class="clear-btn" type="button" @click="convKeyword = ''">
            <el-icon><Close /></el-icon>
          </button>
        </div>
      </div>

      <div v-if="conversationLoading" class="placeholder">加载会话中…</div>
      <div v-else-if="filteredConversations.length === 0" class="placeholder">
        {{ convKeyword ? '没有匹配的会话' : '暂无会话，去个人主页发私信吧' }}
      </div>

      <div v-else class="convs">
        <div
          v-for="item in filteredConversations"
          :key="item.target_id"
          class="conv"
          :class="{ on: !isNarrowScreen && Number(selectedTargetId) === Number(item.target_id) }"
          @click="selectConversation(item)"
        >
          <el-avatar
            :size="44"
            :src="item.user?.avatar || ''"
            class="conv-av"
            @click.stop="goToUserProfile(item.user?.id)"
          >
            {{ (item.user?.nickname || item.user?.username || 'U').charAt(0) }}
          </el-avatar>

          <div class="t">
            <div class="r1">
              <b>{{ item.user?.nickname || item.target_name || '用户' }}</b>
              <span>{{ formatConvTime(item.last_time) }}</span>
            </div>
            <div class="r2">
              <p>{{ item.last_msg || '暂无消息' }}</p>
              <span v-if="item.unread > 0" class="unread">{{ item.unread > 99 ? '99+' : item.unread }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 右侧聊天窗 -->
    <section class="thread">
      <template v-if="selectedTargetId">
        <header class="hd">
          <button
            class="ui-icon-btn m-back"
            type="button"
            aria-label="返回会话列表"
            @click="backToConversationList"
          >
            <el-icon><ArrowLeft /></el-icon>
          </button>

          <el-avatar
            :size="40"
            :src="selectedPeerAvatar"
            class="peer-av"
            @click="goToUserProfile(selectedTargetId)"
          >
            {{ (selectedUserName || 'U').charAt(0) }}
          </el-avatar>

          <div class="t" @click="goToUserProfile(selectedTargetId)">
            <b>{{ selectedUserName }}</b>
            <span class="ws-state" :class="{ online: wsConnected }">
              {{ wsConnected ? '实时通道已连接' : '实时通道重连中…' }}
            </span>
          </div>

          <button
            class="ui-icon-btn"
            type="button"
            title="查看主页"
            aria-label="查看主页"
            @click="goToUserProfile(selectedTargetId)"
          >
            <el-icon><User /></el-icon>
          </button>
        </header>

        <div ref="chatListRef" class="msgs" @scroll="onChatScroll">
          <div v-if="loadingHistory" class="history-loading">加载更早的消息…</div>

          <template v-for="(msg, idx) in messages" :key="msg.id">
            <div v-if="shouldShowTimeDivider(idx)" class="day">
              {{ formatDividerTime(msg.created_at) }}
            </div>

            <div class="msg" :class="{ me: Number(msg.from_user_id) === Number(currentUserId) }">
              <el-avatar
                v-if="Number(msg.from_user_id) !== Number(currentUserId)"
                :size="28"
                :src="msg.from_user?.avatar || selectedPeerAvatar"
                class="msg-av"
                @click="goToUserProfile(msg.from_user?.id || selectedTargetId)"
              >
                {{ (msg.from_user?.nickname || selectedUserName || 'U').charAt(0) }}
              </el-avatar>

              <div class="bub">{{ msg.content }}</div>

              <span class="time">
                {{ formatClock(msg.created_at) }}
                <template v-if="Number(msg.from_user_id) === Number(currentUserId)">
                  <span v-if="msg._pending" class="status-ic pending" title="发送中">·</span>
                  <span v-else-if="msg.is_read" class="status-ic read" title="已读">✓✓</span>
                  <span v-else class="status-ic sent" title="已送达">✓</span>
                </template>
              </span>
            </div>
          </template>
        </div>

        <footer class="composer-bar">
          <div class="box">
            <input
              v-model="inputContent"
              type="text"
              maxlength="1000"
              placeholder="发消息… Enter 发送"
              @keyup.enter.exact.prevent="send"
            />

            <el-popover placement="top-end" :width="248" trigger="click">
              <template #reference>
                <button class="ui-icon-btn emoji-trigger" type="button" aria-label="表情">
                  <span class="emoji-glyph">☺</span>
                </button>
              </template>
              <div class="emoji-grid">
                <button v-for="em in QUICK_EMOJIS" :key="em" type="button" class="emoji-btn" @click="inputContent += em">
                  {{ em }}
                </button>
              </div>
            </el-popover>
          </div>

          <button
            class="send"
            type="button"
            aria-label="发送"
            :disabled="!inputContent.trim() || sending"
            @click="send"
          >
            <el-icon><Promotion /></el-icon>
          </button>
        </footer>
      </template>

      <div v-else class="no-chat">
        <div class="no-chat-ic">
          <el-icon><ChatDotRound /></el-icon>
        </div>
        <h4>选择一个联系人开始聊天</h4>
        <p>消息通过 WebSocket 实时送达</p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { messageApi } from '../api'
import { useUserStore } from '../stores/user'
import { getAuthToken } from '../utils/authStorage'

const QUICK_EMOJIS = ['😀', '😂', '🥰', '😎', '🤔', '🙌', '🔥', '✨', '🎉', '❤️', '👍', '🙏', '☕', '📷', '🎵', '👋']

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const conversations = ref([])
const convKeyword = ref('')
const conversationLoading = ref(false)
const selectedTargetId = ref(0)
const selectedUserName = ref('')

const messages = ref([])
const inputContent = ref('')
const sending = ref(false)
const chatListRef = ref(null)
const wsConnected = ref(false)
let ws = null
let reconnectTimer = null
let reconnectAttempt = 0

const narrowQuery = window.matchMedia('(max-width: 860px)')
const isNarrowScreen = ref(narrowQuery.matches)

function handleNarrowChange(event) {
  isNarrowScreen.value = event.matches
}

const historyPage = ref(1)
const historyHasMore = ref(false)
const loadingHistory = ref(false)

const pendingReqMap = new Map()
const pendingMessageMap = new Map()
const MAX_RECONNECT_DELAY_MS = 30000

const currentUser = computed(() => userStore.userInfo)
const currentUserId = computed(() => currentUser.value?.id || 0)

const filteredConversations = computed(() => {
  const q = convKeyword.value.trim().toLowerCase()
  if (!q) return conversations.value
  return conversations.value.filter((item) => {
    const nick = (item.user?.nickname || item.target_name || '').toLowerCase()
    const uname = (item.user?.username || '').toLowerCase()
    const last = (item.last_msg || '').toLowerCase()
    return nick.includes(q) || uname.includes(q) || last.includes(q)
  })
})

const selectedPeerAvatar = computed(() => {
  const conv = conversations.value.find((x) => Number(x.target_id) === Number(selectedTargetId.value))
  if (conv?.user?.avatar) return conv.user.avatar
  for (let i = messages.value.length - 1; i >= 0; i -= 1) {
    const msg = messages.value[i]
    if (Number(msg.from_user_id) === Number(selectedTargetId.value)) return msg.from_user?.avatar || ''
  }
  return ''
})

function initSelectedTargetFromRoute() {
  const target = Number(route.query.target || route.query.user_id || route.query.to || 0)
  if (!target) return
  selectedTargetId.value = target
  selectedUserName.value = route.query.name ? String(route.query.name) : '私信'
  ensureSelectedConversationVisible()
}

onMounted(async () => {
  narrowQuery.addEventListener('change', handleNarrowChange)
  initSelectedTargetFromRoute()
  await connectWSWithAuth()
})

onUnmounted(() => {
  narrowQuery.removeEventListener('change', handleNarrowChange)
  clearReconnectTimer()
  closeWS()
  pendingReqMap.clear()
})

function makeReqId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

function closeWS() {
  if (ws) {
    ws.onopen = null
    ws.onmessage = null
    ws.onclose = null
    ws.onerror = null
    ws.close()
    ws = null
  }
  wsConnected.value = false
}

function sendWSRequest(type, data, timeoutMs = 6000) {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    return Promise.reject(new Error('ws not connected'))
  }

  const reqId = makeReqId()
  const payload = { type, data: { ...(data || {}), req_id: reqId } }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingReqMap.delete(reqId)
      reject(new Error('request timeout'))
    }, timeoutMs)

    pendingReqMap.set(reqId, {
      resolve: (res) => {
        clearTimeout(timer)
        resolve(res)
      },
      reject: (err) => {
        clearTimeout(timer)
        reject(err)
      },
    })

    ws.send(JSON.stringify(payload))
  })
}

async function loadConversations() {
  ensureSelectedConversationVisible()
  conversationLoading.value = true
  try {
    let res
    if (wsConnected.value && ws?.readyState === WebSocket.OPEN) {
      res = await sendWSRequest('message:conversations', { page: 1, page_size: 50 })
    } else {
      const httpRes = await messageApi.getConversations(1, 50)
      res = httpRes?.data || httpRes
    }
    conversations.value = mergeSelectedConversation(res?.list || [])
    if (selectedTargetId.value) {
      ensureSelectedConversationVisible()
    }
  } catch (e) {
    ElMessage.error(e?.message || '获取会话失败')
  } finally {
    conversationLoading.value = false
  }
}

function selectedConversationPlaceholder() {
  const targetId = Number(selectedTargetId.value)
  if (!targetId) return null
  return {
    target_id: targetId,
    target_name: selectedUserName.value || '私信',
    user: { id: targetId, nickname: selectedUserName.value || '私信' },
    last_msg: '',
    last_time: '',
    unread: 0,
  }
}

function mergeSelectedConversation(list) {
  const merged = Array.isArray(list) ? [...list] : []
  const placeholder = selectedConversationPlaceholder()
  if (!placeholder) return merged
  const exists = merged.some((item) => Number(item.target_id) === Number(placeholder.target_id))
  if (!exists) merged.unshift(placeholder)
  return merged
}

function ensureSelectedConversationVisible() {
  const placeholder = selectedConversationPlaceholder()
  if (!placeholder) return
  const exists = conversations.value.some((item) => Number(item.target_id) === Number(placeholder.target_id))
  if (!exists) conversations.value.unshift(placeholder)
}

async function loadMessages(targetId) {
  if (!targetId) return
  historyPage.value = 1
  try {
    const res = await fetchHistory(targetId, 1)
    const list = res?.list || []
    messages.value = list.slice().reverse()
    historyHasMore.value = resolveHasMore(res, list, 1)
    const idx = conversations.value.findIndex((item) => Number(item.target_id) === Number(targetId))
    if (idx >= 0) {
      conversations.value[idx] = { ...conversations.value[idx], unread: 0 }
    }
    await nextTick()
    scrollToBottom()
  } catch (e) {
    ElMessage.error(e?.message || '获取历史消息失败')
  }
}

async function fetchHistory(targetId, page) {
  if (wsConnected.value && ws?.readyState === WebSocket.OPEN) {
    return sendWSRequest('message:history', { target_user_id: targetId, page, page_size: 100 })
  }
  const httpRes = await messageApi.getHistory(targetId, page, 100)
  return httpRes?.data || httpRes
}

function resolveHasMore(res, list, page) {
  if (res?.has_more !== undefined) return !!res.has_more
  const total = Number(res?.total)
  if (!Number.isNaN(total) && total > 0) return page * 100 < total
  return list.length >= 100
}

async function loadOlderMessages() {
  if (!selectedTargetId.value || !historyHasMore.value || loadingHistory.value) return
  loadingHistory.value = true
  const el = chatListRef.value
  const prevHeight = el ? el.scrollHeight : 0
  try {
    const page = historyPage.value + 1
    const res = await fetchHistory(selectedTargetId.value, page)
    const rawList = res?.list || []
    if (rawList.length > 0) historyPage.value = page
    historyHasMore.value = resolveHasMore(res, rawList, page)
    const older = rawList.slice().reverse()
    if (older.length > 0) {
      messages.value = [...older, ...messages.value]
      await nextTick()
      if (el) el.scrollTop = el.scrollHeight - prevHeight
    }
  } catch (e) {
    ElMessage.error(e?.message || '获取历史消息失败')
  } finally {
    loadingHistory.value = false
  }
}

function onChatScroll() {
  const el = chatListRef.value
  if (!el || el.scrollTop > 60) return
  loadOlderMessages()
}

function backToConversationList() {
  selectedTargetId.value = 0
  selectedUserName.value = ''
  messages.value = []
  historyHasMore.value = false
  historyPage.value = 1
  router.replace({ path: '/messages' })
}

function selectConversation(item) {
  selectedTargetId.value = Number(item.target_id)
  selectedUserName.value = item.user?.nickname || item.target_name || '私信'
  router.replace({ path: '/messages', query: { target: selectedTargetId.value, name: selectedUserName.value } })
  loadMessages(selectedTargetId.value)
}

function enrichIncomingMessage(msg) {
  if (!msg || Number(msg.from_user_id) === Number(currentUserId.value)) return msg
  if (!msg.from_user || !msg.from_user.avatar) {
    const conv = conversations.value.find((x) => Number(x.target_id) === Number(msg.from_user_id))
    if (conv?.user) {
      msg.from_user = { ...msg.from_user, ...conv.user }
    }
  }
  return msg
}

function upsertConversationPreview(msg, isIncoming) {
  const currentId = Number(currentUserId.value)
  const fromUserId = Number(msg.from_user_id)
  const toUserId = Number(msg.to_user_id)
  const targetId = fromUserId === currentId ? toUserId : fromUserId
  if (!targetId) return

  const unreadInc = isIncoming && Number(selectedTargetId.value) !== targetId ? 1 : 0
  const idx = conversations.value.findIndex((x) => Number(x.target_id) === targetId)

  if (idx >= 0) {
    const old = conversations.value[idx]
    const mergedUser =
      old.user && Object.keys(old.user).length > 0
        ? old.user
        : fromUserId === currentId
          ? msg.to_user || {}
          : msg.from_user || {}
    conversations.value[idx] = {
      ...old,
      user: mergedUser,
      last_msg: msg.content,
      last_time: msg.created_at,
      unread: Math.max(0, Number(old.unread) || 0) + unreadInc,
    }
  } else {
    const user = fromUserId === currentId ? msg.to_user || {} : msg.from_user || {}
    conversations.value.unshift({
      target_id: targetId,
      target_name: user.nickname || selectedUserName.value || '用户',
      user,
      last_msg: msg.content,
      last_time: msg.created_at,
      unread: unreadInc,
    })
  }

  conversations.value.sort((a, b) => new Date(b.last_time || 0).getTime() - new Date(a.last_time || 0).getTime())
}

async function send() {
  const content = inputContent.value.trim()
  if (!content || !selectedTargetId.value) return

  if (!ws || ws.readyState !== WebSocket.OPEN || !wsConnected.value) {
    ElMessage.error('实时消息通道未连接，请等待重连后再发送')
    connectWSWithAuth()
    return
  }

  sending.value = true
  try {
    const clientMsgId = makeReqId()
    const pending = {
      id: `pending-${clientMsgId}`,
      from_user_id: Number(currentUserId.value),
      to_user_id: Number(selectedTargetId.value),
      content,
      created_at: new Date().toISOString(),
      from_user: currentUser.value || {},
      _pending: true,
      _client_msg_id: clientMsgId,
    }

    messages.value.push(pending)
    pendingMessageMap.set(clientMsgId, pending)
    upsertConversationPreview(pending, false)
    await nextTick()
    scrollToBottom()

    ws.send(
      JSON.stringify({
        type: 'message:send',
        data: {
          to_user_id: selectedTargetId.value,
          content,
          client_msg_id: clientMsgId,
        },
      })
    )
    inputContent.value = ''
  } catch {
    ElMessage.error('发送失败')
  } finally {
    sending.value = false
  }
}

async function connectWSWithAuth() {
  const token = getAuthToken()
  if (!token) {
    wsConnected.value = false
    return
  }
  connectWS(token)
}

function connectWS(token) {
  closeWS()
  clearReconnectTimer()
  initSelectedTargetFromRoute()

  ws = messageApi.connectMessageWS(token)

  ws.onopen = async () => {
    wsConnected.value = true
    reconnectAttempt = 0
    await loadConversations()
    if (selectedTargetId.value) {
      await loadMessages(selectedTargetId.value)
    } else {
      messages.value = []
    }
  }

  ws.onclose = () => {
    wsConnected.value = false
    scheduleReconnect()
  }

  ws.onerror = () => {
    wsConnected.value = false
    loadConversations()
    if (selectedTargetId.value) {
      loadMessages(selectedTargetId.value)
    }
  }

  ws.onmessage = async (event) => {
    try {
      const payload = JSON.parse(event.data || '{}')
      const reqId = payload?.data?.req_id

      if (reqId && pendingReqMap.has(reqId)) {
        const req = pendingReqMap.get(reqId)
        pendingReqMap.delete(reqId)
        req.resolve(payload.data)
        return
      }

      if (payload?.type === 'auth:expired') {
        wsConnected.value = false
        closeWS()
        await connectWSWithAuth()
        return
      }

      if (payload?.type === 'message:ack') {
        const msg = payload?.data?.message
        const clientMsgId = payload?.data?.client_msg_id
        if (msg) {
          upsertConversationPreview(msg, false)
          if (clientMsgId && pendingMessageMap.has(clientMsgId)) {
            const pending = pendingMessageMap.get(clientMsgId)
            const idx = messages.value.findIndex((x) => x === pending || x._client_msg_id === clientMsgId)
            if (idx >= 0) {
              messages.value[idx] = { ...msg, from_user: msg.from_user || currentUser.value || {} }
            } else {
              messages.value.push({ ...msg, from_user: msg.from_user || currentUser.value || {} })
            }
            pendingMessageMap.delete(clientMsgId)
          } else if (
            Number(selectedTargetId.value) === Number(msg.to_user_id) ||
            Number(selectedTargetId.value) === Number(msg.from_user_id)
          ) {
            messages.value.push({ ...msg, from_user: msg.from_user || currentUser.value || {} })
          }
          await nextTick()
          scrollToBottom()
        }
        return
      }

      if (payload?.type === 'message:new') {
        const rawMsg = payload?.data
        if (rawMsg) {
          const msg = enrichIncomingMessage(rawMsg)
          upsertConversationPreview(msg, true)
          const currentId = Number(currentUserId.value)
          const fromUserId = Number(msg.from_user_id)
          const toUserId = Number(msg.to_user_id)
          const targetId = fromUserId === currentId ? toUserId : fromUserId
          if (targetId && Number(targetId) === Number(selectedTargetId.value)) {
            messages.value.push(msg)
            await nextTick()
            scrollToBottom()
          }
        }
        return
      }

      if (payload?.type === 'message:error') {
        const reqIdFromErr = payload?.data?.req_id
        if (reqIdFromErr && pendingReqMap.has(reqIdFromErr)) {
          const req = pendingReqMap.get(reqIdFromErr)
          pendingReqMap.delete(reqIdFromErr)
          req.reject(new Error(payload?.data?.message || 'request failed'))
          return
        }
        const errClientMsgId = payload?.data?.client_msg_id
        if (errClientMsgId && pendingMessageMap.has(errClientMsgId)) {
          const pending = pendingMessageMap.get(errClientMsgId)
          const idx = messages.value.findIndex((x) => x === pending || x._client_msg_id === errClientMsgId)
          if (idx >= 0) messages.value.splice(idx, 1)
          pendingMessageMap.delete(errClientMsgId)
        }
        ElMessage.error(payload?.data?.message || '消息发送失败')
      }
    } catch {
      // ignore parse error
    }
  }
}

function scheduleReconnect() {
  clearReconnectTimer()
  reconnectAttempt += 1
  const delay = Math.min(1000 * 2 ** (reconnectAttempt - 1), MAX_RECONNECT_DELAY_MS)
  reconnectTimer = setTimeout(() => {
    connectWSWithAuth()
  }, delay)
}

function scrollToBottom() {
  const el = chatListRef.value
  if (!el) return
  el.scrollTop = el.scrollHeight
}

function goToUserProfile(userId) {
  if (!userId) return
  router.push(`/profile/${userId}`)
}

function shouldShowTimeDivider(idx) {
  if (idx === 0) return true
  const prev = new Date(messages.value[idx - 1]?.created_at || 0).getTime()
  const curr = new Date(messages.value[idx]?.created_at || 0).getTime()
  if (Number.isNaN(prev) || Number.isNaN(curr)) return false
  return curr - prev > 5 * 60 * 1000
}

function formatClock(timeStr) {
  if (!timeStr) return ''
  const d = new Date(timeStr)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function formatConvTime(timeStr) {
  if (!timeStr) return ''
  const d = new Date(timeStr)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return formatClock(timeStr)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function formatDividerTime(timeStr) {
  if (!timeStr) return ''
  const d = new Date(timeStr)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const clock = formatClock(timeStr)
  if (d.toDateString() === now.toDateString()) return `今天 ${clock}`
  return `${d.getMonth() + 1}月${d.getDate()}日 ${clock}`
}
</script>

<style scoped>
.chat {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  padding: 0;
  margin-bottom: 0;
  overflow: hidden;
  height: calc(100dvh - 116px);
  min-height: 480px;
}

/* ==================== 会话列表 ==================== */
.conv-list {
  border-right: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.conv-list .hd {
  padding: 14px;
  border-bottom: 1px solid var(--border-subtle);
}

.conv-search {
  height: 38px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-radius: var(--r-pill);
  background: var(--surface-base);
  border: 1px solid var(--border-subtle);
  color: var(--text-tertiary);
}

.conv-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  font-size: 13.5px;
}

.conv-search input::placeholder {
  color: var(--text-tertiary);
}

.clear-btn {
  border: 0;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  display: grid;
  place-items: center;
}

.placeholder {
  padding: 28px 18px;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
}

.convs {
  overflow-y: auto;
  flex: 1;
  padding: 8px;
}

.conv {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: var(--r-md);
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease);
}

.conv:hover {
  background: var(--surface-base);
}

.conv.on {
  background: var(--surface-sunken);
}

.conv-av {
  flex-shrink: 0;
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-weight: 700;
}

.conv .t {
  flex: 1;
  min-width: 0;
}

.conv .r1 {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

.conv .r1 b {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.conv .r1 span {
  font-size: 11px;
  color: var(--text-tertiary);
  flex-shrink: 0;
}

.conv .r2 {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}

.conv .r2 p {
  font-size: 13px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.unread {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: var(--r-pill);
  background: var(--accent);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

/* ==================== 聊天窗口 ==================== */
.thread {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}

.thread .hd {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border-subtle);
  flex-shrink: 0;
}

.m-back {
  display: none;
}

.peer-av {
  flex-shrink: 0;
  cursor: pointer;
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-weight: 700;
}

.thread .hd .t {
  flex: 1;
  min-width: 0;
  line-height: 1.35;
  cursor: pointer;
}

.thread .hd .t b {
  display: block;
  font-weight: 700;
  font-size: 15px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ws-state {
  display: block;
  font-size: 12px;
  color: var(--accent);
}

.ws-state.online {
  color: var(--ok);
}

.msgs {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: var(--surface-base);
}

.history-loading {
  text-align: center;
  color: var(--text-tertiary);
  font-size: 12px;
  padding: 4px 0 8px;
}

.day {
  align-self: center;
  font-size: 12px;
  color: var(--text-tertiary);
  margin: 10px 0 4px;
}

.msg {
  display: flex;
  gap: 8px;
  align-items: flex-end;
  max-width: 74%;
}

.msg-av {
  flex-shrink: 0;
  cursor: pointer;
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-size: 11px;
}

.msg .bub {
  padding: 10px 14px;
  border-radius: 18px;
  background: var(--surface-raised);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  font-size: 14px;
  line-height: 1.55;
  word-break: break-word;
  white-space: pre-wrap;
}

.msg.me {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.msg.me .bub {
  background: var(--ink);
  color: var(--on-ink);
  border-color: transparent;
}

.msg .time {
  font-size: 11px;
  color: var(--text-tertiary);
  white-space: nowrap;
  padding-bottom: 4px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.status-ic.read {
  color: var(--ok);
  font-weight: 700;
}

.status-ic.sent {
  color: var(--text-tertiary);
}

/* 底部输入条 */
.composer-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--border-subtle);
  background: var(--surface-raised);
}

.composer-bar .box {
  flex: 1;
  display: flex;
  align-items: center;
  min-height: 42px;
  padding: 0 6px 0 16px;
  border-radius: 22px;
  background: var(--surface-base);
  border: 1px solid var(--border-subtle);
  transition: border-color var(--dur-fast) var(--ease);
}

.composer-bar .box:focus-within {
  border-color: var(--border-strong);
}

.composer-bar input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  height: 40px;
  font-size: 14px;
}

.composer-bar input::placeholder {
  color: var(--text-tertiary);
}

.emoji-trigger {
  width: 32px;
  height: 32px;
}

.emoji-glyph {
  font-size: 17px;
  line-height: 1;
}

.emoji-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 4px;
}

.emoji-btn {
  border: 0;
  background: transparent;
  height: 28px;
  border-radius: 6px;
  font-size: 16px;
  cursor: pointer;
}

.emoji-btn:hover {
  background: var(--surface-sunken);
}

.send {
  width: 42px;
  height: 42px;
  border: 0;
  border-radius: 50%;
  background: var(--ink);
  color: var(--on-ink);
  display: grid;
  place-items: center;
  font-size: 18px;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform var(--dur-fast) var(--ease), opacity var(--dur-fast) var(--ease);
}

.send:active:not(:disabled) {
  transform: scale(0.92);
}

.send:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.no-chat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px;
  color: var(--text-tertiary);
}

.no-chat-ic {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--surface-sunken);
  display: grid;
  place-items: center;
  font-size: 26px;
  margin-bottom: 12px;
}

.no-chat h4 {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
}

.no-chat p {
  font-size: 13px;
  margin-top: 4px;
}

/* ==================== 移动端两级视图 ==================== */
@media (max-width: 860px) {
  .chat {
    grid-template-columns: 1fr;
    height: calc(100dvh - 150px - env(safe-area-inset-bottom, 0px));
    min-height: 360px;
  }

  .conv-list {
    border-right: 0;
  }

  .chat .thread {
    display: none;
  }

  .chat.open .conv-list {
    display: none;
  }

  .chat.open .thread {
    display: flex;
  }

  .m-back {
    display: inline-grid;
  }

  .msg {
    max-width: 86%;
  }
}
</style>
