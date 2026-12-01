<template>
  <article class="card w-card" @click="emit('click-feed', feed.id)">
    <!-- 封面：优先自己的首图，转发动态回退到原动态的封面 -->
    <div v-if="coverUrl" class="w-cover">
      <img :src="coverUrl" loading="lazy" alt="" />
      <span v-if="coverImageTotal > 1" class="w-media-count">{{ coverImageTotal }} 图</span>
    </div>
    <div v-else-if="coverVideo" class="w-cover">
      <video :src="coverVideo" muted preload="metadata" />
      <span class="w-media-count">视频</span>
    </div>

    <div class="w-body">
      <p v-if="feed.content" class="w-text" :class="{ 'w-text-only': !coverUrl && !coverVideo }">
        {{ feed.content }}
      </p>

      <div v-if="feed.feed_type === 1 && feed.original_feed" class="w-repost">
        <b>@{{ feed.original_feed.author?.nickname || '原作者' }}</b>
        <span>{{ feed.original_feed.content || '转发了一条动态' }}</span>
      </div>

      <div class="w-footer">
        <div class="w-author" @click.stop="emit('click-author', feed.author?.id)">
          <el-avatar :size="20" :src="feed.author?.avatar || ''" class="w-avatar">
            {{ (feed.author?.nickname || feed.author?.username || 'U').charAt(0) }}
          </el-avatar>
          <span class="w-nickname">{{ feed.author?.nickname || feed.author?.username || '未知用户' }}</span>
        </div>

        <button
          class="w-like"
          :class="{ on: feed.is_liked }"
          type="button"
          :aria-label="feed.is_liked ? '取消点赞' : '点赞'"
          @click.stop="toggleLike"
        >
          <el-icon><StarFilled v-if="feed.is_liked" /><Star v-else /></el-icon>
          <span>{{ formatCount(feed.like_count) }}</span>
        </button>
      </div>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  feed: {
    type: Object,
    required: true,
  },
})

const emit = defineEmits(['like', 'unlike', 'click-author', 'click-feed'])

function parseMedia(raw) {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const images = computed(() => parseMedia(props.feed.images))
const videos = computed(() => parseMedia(props.feed.videos))
const originalImages = computed(() => parseMedia(props.feed.original_feed?.images))
const originalVideos = computed(() => parseMedia(props.feed.original_feed?.videos))

const ownHasMedia = computed(() => images.value.length > 0 || videos.value.length > 0)
const coverImages = computed(() => (ownHasMedia.value ? images.value : originalImages.value))
const coverVideos = computed(() => (ownHasMedia.value ? videos.value : originalVideos.value))
const coverUrl = computed(() => coverImages.value[0] || '')
const coverVideo = computed(() => (coverUrl.value ? '' : coverVideos.value[0] || ''))
const coverImageTotal = computed(() => coverImages.value.length)

function toggleLike() {
  if (props.feed.is_liked) {
    emit('unlike', props.feed.id)
  } else {
    emit('like', props.feed.id)
  }
}

function formatCount(value) {
  const v = Number(value) || 0
  if (v >= 10000) return `${(v / 10000).toFixed(1).replace(/\.0$/, '')}w`
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return v > 0 ? String(v) : ''
}
</script>

<style scoped>
.w-card {
  break-inside: avoid;
  padding: 0;
  margin-bottom: 16px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform var(--dur-med) var(--ease),
    box-shadow var(--dur-med) var(--ease);
}

.w-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-3);
}

.w-cover {
  position: relative;
  width: 100%;
  background: var(--surface-sunken);
}

.w-cover img,
.w-cover video {
  display: block;
  width: 100%;
  max-height: 360px;
  object-fit: cover;
}

.w-media-count {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 2px 8px;
  border-radius: var(--r-pill);
  background: rgba(17, 17, 26, 0.58);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

.w-body {
  padding: 12px 14px 14px;
}

.w-text {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.w-text-only {
  font-size: 15px;
  line-height: 1.65;
  -webkit-line-clamp: 6;
  padding: 4px 0;
}

.w-repost {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: var(--r-sm);
  background: var(--surface-base);
  border: 1px solid var(--border-subtle);
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.w-repost b {
  color: var(--text-primary);
  margin-right: 4px;
}

.w-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.w-author {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.w-avatar {
  flex-shrink: 0;
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}

.w-nickname {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 500;
}

.w-author:hover .w-nickname {
  color: var(--text-primary);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.w-like {
  margin-left: auto;
  border: 0;
  background: transparent;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--text-tertiary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  padding: 2px 4px;
  border-radius: var(--r-pill);
  transition: color var(--dur-fast) var(--ease), transform var(--dur-fast) var(--ease);
}

.w-like:hover {
  color: var(--text-primary);
}

.w-like:active {
  transform: scale(0.88);
}

.w-like.on {
  color: var(--accent);
}

@media (max-width: 860px) {
  .w-card {
    margin-bottom: 10px;
  }

  .w-body {
    padding: 10px 10px 12px;
  }
}
</style>
