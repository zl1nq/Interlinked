<template>
  <div class="home-grid">
    <!-- 中栏：分段切换 + 内联发布框 + 单列时间线 -->
    <section class="feed-col">
      <div class="feed-head">
        <div class="ui-seg" role="tablist">
          <button type="button" :class="{ on: activeTab === 'following' }" @click="switchTab('following')">关注</button>
          <button type="button" :class="{ on: activeTab === 'recommend' }" @click="switchTab('recommend')">推荐</button>
        </div>
        <button class="ui-icon-btn" type="button" title="刷新动态" aria-label="刷新动态" @click="reloadActiveFeed">
          <el-icon><Refresh /></el-icon>
        </button>
      </div>

      <!-- 内联发帖框 -->
      <div class="card composer">
        <el-avatar :size="42" :src="userStore.userInfo?.avatar || ''" class="composer-avatar">
          {{ (userStore.userInfo?.nickname || userStore.userInfo?.username || '我').charAt(0) }}
        </el-avatar>

        <div class="composer-body">
          <textarea
            ref="composerRef"
            v-model="composeText"
            rows="2"
            maxlength="5000"
            placeholder="分享点新鲜事…"
            @input="autoResize"
          />

          <!-- 媒体预览列表 -->
          <div v-if="mediaItems.length" class="composer-media">
            <div v-for="(item, idx) in mediaItems" :key="item.url + idx" class="cm-item">
              <img v-if="item.kind === 'image'" :src="item.url" alt="" />
              <video v-else :src="item.url" muted preload="metadata" />
              <button class="cm-remove" type="button" aria-label="移除媒体" @click="removeMedia(idx)">×</button>
            </div>
          </div>

          <div class="composer-bar">
            <label class="ui-icon-btn" title="添加图片/视频" :class="{ uploading: mediaUploading }">
              <el-icon><Picture /></el-icon>
              <input
                type="file"
                class="hidden-file"
                accept="image/*,video/*"
                multiple
                :disabled="mediaUploading"
                @change="handleSelectMedia"
              />
            </label>

            <button class="ui-icon-btn" type="button" title="插入话题" @click="insertSnippet('#话题 ')">
              <span class="bar-glyph">#</span>
            </button>

            <button class="ui-icon-btn" type="button" title="提及好友" @click="insertSnippet('@')">
              <span class="bar-glyph">@</span>
            </button>

            <el-popover placement="bottom-start" :width="256" trigger="click">
              <template #reference>
                <button class="ui-icon-btn" type="button" title="表情">
                  <span class="bar-glyph">☺</span>
                </button>
              </template>
              <div class="emoji-grid">
                <button v-for="em in QUICK_EMOJIS" :key="em" type="button" class="emoji-btn" @click="insertSnippet(em)">
                  {{ em }}
                </button>
              </div>
            </el-popover>

            <span class="count">{{ composeText.length }} / 5000</span>

            <button
              class="ui-btn ui-btn-ink ui-btn-sm"
              type="button"
              :disabled="!canPublish || publishing || mediaUploading"
              @click="handlePublish"
            >
              {{ publishing ? '发布中…' : '发布' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 骨架屏 -->
      <div v-if="loading && feeds.length === 0" class="skeleton-list">
        <div v-for="i in 3" :key="i" class="card sk-card">
          <div class="sk-hd">
            <div class="ui-sk sk-av"></div>
            <div class="sk-meta">
              <div class="ui-sk" style="width: 120px; height: 12px"></div>
              <div class="ui-sk" style="width: 84px; height: 10px; margin-top: 8px"></div>
            </div>
          </div>
          <div class="ui-sk" style="height: 12px; margin: 16px 0 8px"></div>
          <div class="ui-sk" style="height: 12px; width: 68%"></div>
          <div class="ui-sk" style="aspect-ratio: 16/9; margin-top: 14px; border-radius: 14px"></div>
        </div>
      </div>

      <!-- 空态 -->
      <div v-else-if="feeds.length === 0" class="card empty-box">
        <div class="empty-ic">
          <el-icon><Compass /></el-icon>
        </div>
        <h4>{{ activeTab === 'following' ? '关注的时间线还是空的' : '暂无推荐动态' }}</h4>
        <p>{{ activeTab === 'following' ? '去发现页看看热门创作者，关注后动态会自动出现在这里' : '稍后再来看看吧' }}</p>
        <button class="ui-btn ui-btn-ink ui-btn-sm" type="button" @click="router.push('/discover')">去发现</button>
      </div>

      <!-- 动态流 -->
      <template v-else>
        <FeedCard
          v-for="feed in feeds"
          :key="feed.id"
          :feed="feed"
          :fresh="freshIds.has(feed.id)"
          @like="handleLike"
          @unlike="handleUnlike"
          @delete="handleDelete"
          @click-author="goToProfile"
          @click-feed="goToFeedDetail"
          @repost-success="reloadActiveFeed"
        />

        <div class="feed-end">
          <button
            v-if="hasMore"
            class="ui-btn ui-btn-ghost ui-btn-sm"
            type="button"
            :disabled="loadingMore"
            @click="loadMore"
          >
            {{ loadingMore ? '加载中…' : '加载更多' }}
          </button>
          <span v-else>
            已经到底了 · 去
            <router-link to="/discover" class="end-link">发现</router-link>
            看看更多
          </span>
        </div>
      </template>
    </section>

    <!-- 右栏：推荐关注 + 快捷入口（≤1180px 自动隐藏） -->
    <aside class="aside">
      <div class="card panel">
        <div class="panel-hd">
          <h3>推荐关注</h3>
          <button v-if="suggestTotal > suggestPageSize" class="refresh-link" type="button" @click="cycleSuggestions">
            换一换
          </button>
        </div>

        <div v-if="suggestLoading && suggestUsers.length === 0" class="suggest-sk">
          <div v-for="i in 3" :key="i" class="who-row">
            <div class="ui-sk" style="width: 40px; height: 40px; border-radius: 50%"></div>
            <div style="flex: 1">
              <div class="ui-sk" style="width: 80px; height: 12px"></div>
              <div class="ui-sk" style="width: 120px; height: 10px; margin-top: 6px"></div>
            </div>
          </div>
        </div>

        <div v-else-if="suggestUsers.length === 0" class="panel-empty">暂无推荐用户</div>

        <div v-else class="suggest-list">
          <div v-for="u in suggestUsers" :key="u.id" class="who-row">
            <el-avatar :size="40" :src="u.avatar || ''" class="who-av" @click="goToProfile(u.id)">
              {{ (u.nickname || u.username || 'U').charAt(0) }}
            </el-avatar>
            <div class="who-t" @click="goToProfile(u.id)">
              <b>{{ u.nickname || u.username }}</b>
              <span>{{ u.bio || `${u.follower_count || 0} 粉丝` }}</span>
            </div>
            <button
              class="ui-btn ui-btn-sm"
              :class="u.is_followed ? 'ui-btn-soft' : 'ui-btn-ink'"
              type="button"
              :disabled="followBusyIds.has(u.id)"
              @click="toggleFollowUser(u)"
            >
              {{ u.is_followed ? '已关注' : '关注' }}
            </button>
          </div>
        </div>
      </div>

      <div class="aside-foot">
        <router-link to="/discover">发现广场</router-link>
        <router-link to="/publish">完整发布页</router-link>
        <router-link to="/ops">运维面板</router-link>
        <span>© 2026 InterLinked</span>
      </div>
    </aside>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { discoverApi, feedApi, followApi, uploadApi } from '../api'
import { useUserStore } from '../stores/user'
import FeedCard from '../components/FeedCard.vue'

const QUICK_EMOJIS = ['😀', '😂', '🥰', '😎', '🤔', '🙌', '🔥', '✨', '🎉', '❤️', '👍', '🌊', '☕', '📷', '🎵', '🚀']

const router = useRouter()
const userStore = useUserStore()

const activeTab = ref('following')
const feeds = ref([])
const loading = ref(false)
const loadingMore = ref(false)
const cursor = ref('')
const recommendPage = ref(1)
const pageSize = 20
const hasMore = ref(true)
const freshIds = reactive(new Set())

// 内联发帖器状态
const composerRef = ref(null)
const composeText = ref('')
const mediaItems = ref([])
const mediaUploading = ref(false)
const publishing = ref(false)
const canPublish = computed(() => !!composeText.value.trim() || mediaItems.value.length > 0)

// 右栏推荐关注
const suggestUsers = ref([])
const suggestLoading = ref(false)
const suggestPage = ref(1)
const suggestPageSize = 4
const suggestTotal = ref(0)
const followBusyIds = reactive(new Set())

onMounted(() => {
  reloadActiveFeed()
  loadSuggestions(1)
})

function switchTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  feeds.value = []
  reloadActiveFeed()
}

async function reloadActiveFeed() {
  loading.value = true
  try {
    if (activeTab.value === 'following') {
      const res = await feedApi.getTimeline('', pageSize)
      feeds.value = res.data.list || []
      hasMore.value = !!res.data.has_more
      cursor.value = res.data.next_cursor || ''
    } else {
      recommendPage.value = 1
      const res = await discoverApi.getPopularFeeds(1, pageSize)
      feeds.value = res.data.list || []
      hasMore.value = !!res.data.has_more
    }
  } catch {
    // handled by interceptor
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  if (!hasMore.value || loadingMore.value) return
  loadingMore.value = true
  try {
    let list = []
    if (activeTab.value === 'following') {
      const res = await feedApi.getTimeline(cursor.value, pageSize)
      list = res.data.list || []
      hasMore.value = !!res.data.has_more
      cursor.value = res.data.next_cursor || cursor.value
    } else {
      const nextPage = recommendPage.value + 1
      const res = await discoverApi.getPopularFeeds(nextPage, pageSize)
      list = res.data.list || []
      if (list.length > 0) recommendPage.value = nextPage
      hasMore.value = !!res.data.has_more
    }
    const existingIds = new Set(feeds.value.map((item) => item.id))
    feeds.value.push(...list.filter((item) => !existingIds.has(item.id)))
  } catch {
    // handled by interceptor
  } finally {
    loadingMore.value = false
  }
}

/* ==================== 内联发帖 ==================== */
function autoResize() {
  const el = composerRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 260)}px`
}

function insertSnippet(snippet) {
  composeText.value += snippet
  composerRef.value?.focus()
  autoResize()
}

async function handleSelectMedia(event) {
  const files = Array.from(event.target.files || [])
  event.target.value = ''
  if (!files.length) return

  const valid = files.filter((f) => f.type?.startsWith('image/') || f.type?.startsWith('video/'))
  if (valid.length !== files.length) {
    ElMessage.warning('仅支持图片和视频文件')
  }
  const remain = Math.max(0, 9 - mediaItems.value.length)
  const picked = valid.slice(0, remain)
  if (!picked.length) {
    ElMessage.warning('最多上传 9 个媒体文件')
    return
  }

  mediaUploading.value = true
  try {
    for (const file of picked) {
      const isVideo = file.type.startsWith('video/')
      const res = isVideo ? await uploadApi.uploadVideo(file) : await uploadApi.uploadImage(file)
      const url = res.data?.url
      if (url) {
        mediaItems.value.push({ kind: isVideo ? 'video' : 'image', url })
      }
    }
  } catch {
    // handled by interceptor
  } finally {
    mediaUploading.value = false
  }
}

function removeMedia(idx) {
  mediaItems.value.splice(idx, 1)
}

async function handlePublish() {
  if (!canPublish.value || publishing.value) return
  publishing.value = true
  try {
    const images = mediaItems.value.filter((m) => m.kind === 'image').map((m) => m.url)
    const videos = mediaItems.value.filter((m) => m.kind === 'video').map((m) => m.url)
    const res = await feedApi.publish({
      content: composeText.value.trim(),
      images,
      videos,
    })
    composeText.value = ''
    mediaItems.value = []
    if (composerRef.value) composerRef.value.style.height = 'auto'

    const created = res.data
    if (created?.id) {
      freshIds.add(created.id)
      feeds.value = [created, ...feeds.value.filter((f) => f.id !== created.id)]
      setTimeout(() => freshIds.delete(created.id), 1500)
    } else {
      await reloadActiveFeed()
    }
    ElMessage.success('发布成功')
  } catch {
    // handled by interceptor
  } finally {
    publishing.value = false
  }
}

/* ==================== 推荐关注 ==================== */
async function loadSuggestions(page = 1) {
  suggestLoading.value = true
  try {
    const res = await discoverApi.getPopularUsers(page, suggestPageSize)
    suggestUsers.value = res.data.list || []
    suggestTotal.value = res.data.total || 0
    suggestPage.value = page
  } catch {
    // handled by interceptor
  } finally {
    suggestLoading.value = false
  }
}

function cycleSuggestions() {
  const maxPage = Math.max(1, Math.ceil(suggestTotal.value / suggestPageSize))
  const nextPage = suggestPage.value >= maxPage ? 1 : suggestPage.value + 1
  loadSuggestions(nextPage)
}

async function toggleFollowUser(user) {
  if (followBusyIds.has(user.id)) return
  followBusyIds.add(user.id)
  try {
    if (user.is_followed) {
      await followApi.unfollow(user.id)
      user.is_followed = false
    } else {
      await followApi.follow(user.id)
      user.is_followed = true
    }
  } catch {
    // handled by interceptor
  } finally {
    followBusyIds.delete(user.id)
  }
}

/* ==================== 互动操作 ==================== */
async function handleLike(feedId) {
  try {
    await feedApi.like(feedId)
    const feed = feeds.value.find((item) => item.id === feedId)
    if (feed) {
      feed.is_liked = true
      feed.like_count = (feed.like_count || 0) + 1
    }
  } catch {
    // handled by interceptor
  }
}

async function handleUnlike(feedId) {
  try {
    await feedApi.unlike(feedId)
    const feed = feeds.value.find((item) => item.id === feedId)
    if (feed) {
      feed.is_liked = false
      feed.like_count = Math.max((feed.like_count || 0) - 1, 0)
    }
  } catch {
    // handled by interceptor
  }
}

async function handleDelete(feedId) {
  try {
    await feedApi.deleteFeed(feedId)
    feeds.value = feeds.value.filter((item) => item.id !== feedId)
    ElMessage.success('删除成功')
  } catch {
    // handled by interceptor
  }
}

function goToProfile(userId) {
  if (!userId) return
  router.push(`/profile/${userId}`)
}

function goToFeedDetail(feedId) {
  if (!feedId) return
  router.push(`/feed/${feedId}`)
}
</script>

<style scoped>
.home-grid {
  display: grid;
  grid-template-columns: minmax(0, 640px) 320px;
  gap: 24px;
  justify-content: center;
  align-items: start;
}

.feed-col {
  min-width: 0;
}

.feed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

/* ==================== 内联发帖框 ==================== */
.composer {
  padding: 16px;
  margin-bottom: 14px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.composer-avatar {
  flex-shrink: 0;
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-weight: 700;
}

.composer-body {
  flex: 1;
  min-width: 0;
}

.composer textarea {
  width: 100%;
  border: 0;
  outline: 0;
  resize: none;
  background: transparent;
  color: var(--text-primary);
  font-family: inherit;
  font-size: 15px;
  min-height: 52px;
  padding-top: 6px;
  line-height: 1.6;
}

.composer textarea::placeholder {
  color: var(--text-tertiary);
}

.composer-media {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.cm-item {
  position: relative;
  width: 76px;
  height: 76px;
  border-radius: var(--r-input);
  overflow: hidden;
  background: var(--surface-sunken);
  border: 1px solid var(--border-subtle);
}

.cm-item img,
.cm-item video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cm-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border: 0;
  border-radius: 50%;
  background: rgba(17, 17, 19, 0.72);
  color: #fff;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.composer-bar {
  display: flex;
  align-items: center;
  gap: 2px;
  border-top: 1px solid var(--border-subtle);
  padding-top: 10px;
  margin-top: 8px;
}

.hidden-file {
  display: none;
}

.uploading {
  opacity: 0.45;
  pointer-events: none;
}

.bar-glyph {
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
}

.composer-bar .count {
  margin-left: auto;
  margin-right: 10px;
  font-size: 12px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
}

.emoji-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 4px;
}

.emoji-btn {
  border: 0;
  background: transparent;
  height: 30px;
  border-radius: 8px;
  font-size: 17px;
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease);
}

.emoji-btn:hover {
  background: var(--surface-sunken);
}

/* ==================== 骨架屏 & 空态 ==================== */
.sk-card {
  padding: 18px;
  margin-bottom: 12px;
}

.sk-hd {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sk-av {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  flex-shrink: 0;
}

.sk-meta {
  flex: 1;
}

.empty-box {
  text-align: center;
  padding: 52px 24px;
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
  color: var(--text-primary);
}

.empty-box p {
  color: var(--text-tertiary);
  margin: 6px 0 16px;
  font-size: 13.5px;
}

.feed-end {
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
  padding: 16px 0 36px;
}

.end-link {
  color: var(--text-primary);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* ==================== 右侧栏 ==================== */
.aside {
  display: flex;
  flex-direction: column;
  gap: 16px;
  position: sticky;
  top: 20px;
}

.panel {
  padding: 18px;
  margin-bottom: 0;
}

.panel-hd {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 12px;
}

.panel-hd h3 {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
}

.refresh-link {
  border: 0;
  background: transparent;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-tertiary);
  cursor: pointer;
}

.refresh-link:hover {
  color: var(--text-primary);
}

.panel-empty {
  font-size: 13px;
  color: var(--text-tertiary);
  padding: 12px 0;
  text-align: center;
}

.who-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
}

.who-av {
  flex-shrink: 0;
  cursor: pointer;
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-weight: 700;
}

.who-t {
  flex: 1;
  min-width: 0;
  line-height: 1.35;
  cursor: pointer;
}

.who-t b {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.who-t:hover b {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.who-t span {
  display: block;
  font-size: 12px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.aside-foot {
  font-size: 12px;
  color: var(--text-tertiary);
  padding: 0 6px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
}

.aside-foot a:hover {
  color: var(--text-primary);
}

@media (max-width: 1180px) {
  .home-grid {
    grid-template-columns: minmax(0, 1fr);
    max-width: 680px;
    margin: 0 auto;
  }

  .aside {
    display: none;
  }
}
</style>
