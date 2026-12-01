<template>
  <div class="discover-page">
    <!-- 热门创作者横滑条 -->
    <section v-if="popularUsers.length" class="card popular-users">
      <div class="sec-hd">
        <h3>热门创作者</h3>
        <span class="sec-sub">点击头像查看主页或一键关注</span>
      </div>
      <div class="user-strip">
        <div v-for="u in popularUsers" :key="u.id" class="creator-card">
          <el-avatar :size="52" :src="u.avatar || ''" class="creator-av" @click="goToProfile(u.id)">
            {{ (u.nickname || u.username || 'U').charAt(0) }}
          </el-avatar>
          <div class="creator-name" @click="goToProfile(u.id)">
            <span>{{ u.nickname || u.username }}</span>
            <el-icon v-if="u.is_big_v" class="verified-ic"><CircleCheckFilled /></el-icon>
          </div>
          <div class="creator-meta">{{ formatCount(u.follower_count) }} 粉丝</div>
          <button
            class="ui-btn ui-btn-sm creator-follow"
            :class="u.is_followed ? 'ui-btn-soft' : 'ui-btn-ink'"
            type="button"
            :disabled="followBusyIds.has(u.id)"
            @click="toggleFollow(u)"
          >
            {{ u.is_followed ? '已关注' : '关注' }}
          </button>
        </div>
      </div>
    </section>

    <!-- 热门动态多列瀑布流 -->
    <section class="popular-feeds">
      <div v-if="feedLoading && popularFeeds.length === 0" class="masonry">
        <div v-for="i in 8" :key="i" class="card sk-wf">
          <div class="ui-sk" :style="{ height: `${140 + (i % 3) * 55}px`, borderRadius: 0 }"></div>
          <div class="sk-wf-b">
            <div class="ui-sk" style="height: 12px; width: 88%"></div>
            <div class="ui-sk" style="height: 12px; width: 55%; margin-top: 8px"></div>
            <div class="sk-wf-f">
              <div class="ui-sk" style="width: 20px; height: 20px; border-radius: 50%"></div>
              <div class="ui-sk" style="width: 60px; height: 10px"></div>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="!feedLoading && popularFeeds.length === 0 && feedsLoaded" class="card empty-box">
        <div class="empty-ic">
          <el-icon><Compass /></el-icon>
        </div>
        <h4>暂无热门动态</h4>
        <p>抢先发布第一条精彩动态吧</p>
        <button class="ui-btn ui-btn-ink ui-btn-sm" type="button" @click="router.push('/publish')">去发布</button>
      </div>

      <template v-else>
        <div class="masonry">
          <FeedWaterfallCard
            v-for="feed in popularFeeds"
            :key="feed.id"
            :feed="feed"
            @like="handleLike"
            @unlike="handleUnlike"
            @click-author="goToProfile"
            @click-feed="goToFeedDetail"
          />
        </div>

        <div class="load-more">
          <button
            v-if="feedHasMore"
            class="ui-btn ui-btn-ghost ui-btn-sm"
            type="button"
            :disabled="feedLoadingMore"
            @click="loadMoreFeeds"
          >
            {{ feedLoadingMore ? '加载中…' : '加载更多' }}
          </button>
          <span v-else>已经到底了</span>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { discoverApi, feedApi, followApi } from '../api'
import FeedWaterfallCard from '../components/FeedWaterfallCard.vue'

const router = useRouter()
const route = useRoute()

const popularUsers = ref([])
const popularFeeds = ref([])
const feedLoading = ref(false)
const feedLoadingMore = ref(false)
const feedPage = ref(1)
const feedHasMore = ref(false)
const feedsLoaded = ref(false)
const followBusyIds = reactive(new Set())
const likeInFlight = new Set()

onMounted(() => {
  const q = String(route.query.keyword || '').trim()
  if (q) {
    router.replace({ path: '/search_result', query: { keyword: q, type: 'users' } })
    return
  }
  loadPopular()
})

async function loadPopular() {
  feedLoading.value = true
  try {
    const [usersRes, feedsRes] = await Promise.all([
      discoverApi.getPopularUsers(1, 12),
      discoverApi.getPopularFeeds(1, 16),
    ])
    popularUsers.value = usersRes.data.list || []
    popularFeeds.value = feedsRes.data.list || []
    feedHasMore.value = !!feedsRes.data.has_more
  } catch {
    // handled by interceptor
  } finally {
    feedLoading.value = false
    feedsLoaded.value = true
  }
}

async function loadMoreFeeds() {
  if (!feedHasMore.value || feedLoadingMore.value) return
  feedLoadingMore.value = true
  try {
    const nextPage = feedPage.value + 1
    const res = await discoverApi.getPopularFeeds(nextPage, 16)
    const list = res.data.list || []
    if (list.length > 0) feedPage.value = nextPage
    const existing = new Set(popularFeeds.value.map((f) => f.id))
    popularFeeds.value.push(...list.filter((f) => !existing.has(f.id)))
    feedHasMore.value = !!res.data.has_more
  } catch {
    // handled by interceptor
  } finally {
    feedLoadingMore.value = false
  }
}

async function toggleFollow(user) {
  if (followBusyIds.has(user.id)) return
  followBusyIds.add(user.id)
  try {
    if (user.is_followed) {
      await followApi.unfollow(user.id)
      user.is_followed = false
      user.follower_count = Math.max(0, (user.follower_count || 0) - 1)
    } else {
      await followApi.follow(user.id)
      user.is_followed = true
      user.follower_count = (user.follower_count || 0) + 1
    }
  } catch {
    // handled by interceptor
  } finally {
    followBusyIds.delete(user.id)
  }
}

async function handleLike(feedId) {
  if (likeInFlight.has(feedId)) return
  likeInFlight.add(feedId)
  try {
    await feedApi.like(feedId)
    const feed = popularFeeds.value.find((f) => f.id === feedId)
    if (feed) {
      feed.is_liked = true
      feed.like_count = (feed.like_count || 0) + 1
    }
  } catch {
    // handled by interceptor
  } finally {
    likeInFlight.delete(feedId)
  }
}

async function handleUnlike(feedId) {
  if (likeInFlight.has(feedId)) return
  likeInFlight.add(feedId)
  try {
    await feedApi.unlike(feedId)
    const feed = popularFeeds.value.find((f) => f.id === feedId)
    if (feed) {
      feed.is_liked = false
      feed.like_count = Math.max((feed.like_count || 0) - 1, 0)
    }
  } catch {
    // handled by interceptor
  } finally {
    likeInFlight.delete(feedId)
  }
}

function formatCount(value) {
  const v = Number(value) || 0
  if (v >= 10000) return `${(v / 10000).toFixed(1).replace(/\.0$/, '')}w`
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return String(v)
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
.discover-page {
  min-width: 0;
}

.popular-users {
  padding: 16px 18px 18px;
  margin-bottom: 18px;
}

.sec-hd {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.sec-hd h3 {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
}

.sec-sub {
  font-size: 12px;
  color: var(--text-tertiary);
}

.user-strip {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
}

.user-strip::-webkit-scrollbar {
  display: none;
}

.creator-card {
  flex: 0 0 auto;
  width: 116px;
  padding: 14px 10px 12px;
  border-radius: var(--r-md);
  background: var(--surface-base);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  transition: border-color var(--dur-fast) var(--ease);
}

.creator-card:hover {
  border-color: var(--border-strong);
}

.creator-av {
  cursor: pointer;
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-weight: 700;
}

.creator-name {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
}

.creator-name span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.verified-ic {
  color: var(--brand-linked);
  font-size: 13px;
  flex-shrink: 0;
}

.creator-meta {
  font-size: 11.5px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
}

.creator-follow {
  margin-top: 4px;
  height: 28px;
  padding: 0 14px;
  font-size: 12px;
}

/* ==================== 多列瀑布流（源自 ui-demo.html） ==================== */
.masonry {
  columns: 4 230px;
  column-gap: 16px;
}

.sk-wf {
  break-inside: avoid;
  padding: 0;
  margin-bottom: 16px;
  overflow: hidden;
}

.sk-wf-b {
  padding: 12px 14px 14px;
}

.sk-wf-f {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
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
  color: var(--text-tertiary);
  font-size: 13px;
  padding: 16px 0 36px;
}

@media (max-width: 860px) {
  .masonry {
    columns: 2;
    column-gap: 10px;
  }

  .sec-sub {
    display: none;
  }
}
</style>
