<template>
  <article class="card post" :class="{ fresh }">
    <!-- 头部：头像 + 昵称/@用户名/时间 + 更多菜单 -->
    <header class="post-hd">
      <div class="av-trigger" @click.stop="$emit('click-author', feed.author?.id)">
        <el-avatar :size="42" :src="feed.author?.avatar || ''" class="post-avatar">
          {{ (feed.author?.nickname || feed.author?.username || 'U').charAt(0) }}
        </el-avatar>
      </div>

      <div class="meta" @click.stop="$emit('click-author', feed.author?.id)">
        <div class="name-line">
          <b>{{ feed.author?.nickname || '未知用户' }}</b>
          <el-icon v-if="feed.author?.is_big_v" class="verified-ic" title="认证创作者"><CircleCheckFilled /></el-icon>
        </div>
        <span>@{{ feed.author?.username || 'user' }} · {{ formatTime(feed.created_at) }}</span>
      </div>

      <el-dropdown trigger="click" placement="bottom-end" @command="handleMoreCommand">
        <button class="ui-icon-btn more-btn" type="button" aria-label="更多操作" @click.stop>
          <el-icon><MoreFilled /></el-icon>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="detail">查看详情</el-dropdown-item>
            <el-dropdown-item command="copy">复制链接</el-dropdown-item>
            <el-dropdown-item v-if="canDelete" command="delete" divided>
              <span class="danger-text">删除动态</span>
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </header>

    <!-- 正文（安全高亮 #话题 与 @提及） -->
    <div v-if="feed.content" class="post-text" @click="emit('click-feed', feed.id)">
      <template v-for="(seg, idx) in contentSegments" :key="idx">
        <span
          v-if="seg.type === 'tag'"
          class="text-tag"
          @click.stop="searchTag(seg.value)"
        >{{ seg.text }}</span>
        <span v-else-if="seg.type === 'at'" class="text-at">{{ seg.text }}</span>
        <template v-else>{{ seg.text }}</template>
      </template>
    </div>

    <!-- 转发引用框 -->
    <div
      v-if="feed.feed_type === 1 && feed.original_feed"
      class="quote"
      @click.stop="emit('click-feed', feed.original_feed.id)"
    >
      <div class="q-hd">
        <el-avatar :size="20" :src="feed.original_feed.author?.avatar || ''" class="q-avatar">
          {{ (feed.original_feed.author?.nickname || '原').charAt(0) }}
        </el-avatar>
        <b @click.stop="$emit('click-author', feed.original_feed.author?.id)">
          {{ feed.original_feed.author?.nickname || '原作者' }}
        </b>
        <span class="q-handle">@{{ feed.original_feed.author?.username || 'author' }}</span>
      </div>
      <p v-if="feed.original_feed.content">{{ feed.original_feed.content }}</p>

      <div
        v-if="originalImages.length"
        class="media quote-media"
        :class="mediaClass(originalImages.length)"
        @click.stop
      >
        <el-image
          v-for="(img, idx) in originalImages.slice(0, 9)"
          :key="img + idx"
          :src="img"
          fit="cover"
          class="media-img"
          :preview-src-list="originalImages"
          :initial-index="idx"
          preview-teleported
          lazy
        />
      </div>

      <div v-if="originalVideos.length" class="video-wrap quote-video" @click.stop>
        <video
          v-for="(video, idx) in originalVideos"
          :key="video + idx"
          class="feed-video"
          :src="video"
          controls
          preload="metadata"
        />
      </div>
    </div>

    <div v-else-if="feed.feed_type === 1 && feed.original_deleted" class="quote quote-deleted">
      原动态已被作者删除
    </div>

    <!-- 图片网格 -->
    <div v-if="images.length" class="media" :class="mediaClass(images.length)" @click.stop>
      <el-image
        v-for="(img, idx) in images.slice(0, 9)"
        :key="img + idx"
        :src="img"
        fit="cover"
        class="media-img"
        :preview-src-list="images"
        :initial-index="idx"
        preview-teleported
        lazy
      />
    </div>

    <!-- 视频播放 -->
    <div v-if="videos.length" class="video-wrap" @click.stop>
      <video
        v-for="(video, idx) in videos"
        :key="video + idx"
        class="feed-video"
        :src="video"
        controls
        preload="metadata"
      />
    </div>

    <!-- 底部直接操作条（评论 / 转发 / 点赞 / 分享） -->
    <div class="actions" @click.stop>
      <button
        class="act"
        :class="{ active: showInteractions }"
        type="button"
        aria-label="评论"
        @click="toggleInteractions"
      >
        <el-icon><ChatDotRound /></el-icon>
        <span v-if="feed.comment_count">{{ feed.comment_count }}</span>
      </button>

      <button class="act" type="button" aria-label="转发" @click="openRepostDialog">
        <el-icon><Refresh /></el-icon>
        <span v-if="feed.share_count">{{ feed.share_count }}</span>
      </button>

      <button
        class="act like"
        :class="{ on: feed.is_liked }"
        type="button"
        :aria-label="feed.is_liked ? '取消点赞' : '点赞'"
        @click="handleLikeAction"
      >
        <el-icon><StarFilled v-if="feed.is_liked" /><Star v-else /></el-icon>
        <span v-if="feed.like_count">{{ feed.like_count }}</span>
      </button>

      <button class="act share" type="button" aria-label="分享链接" @click="copyFeedLink">
        <el-icon><Share /></el-icon>
      </button>
    </div>

    <!-- 展开互动区：点赞列表 + 楼中楼评论 + 输入框 -->
    <div v-if="showInteractions" class="interactions-panel" @click.stop>
      <div v-if="feed.like_count > 0 && likers.length > 0" class="likes-bar">
        <el-icon class="heart-ic"><StarFilled /></el-icon>
        <div class="likes-names">
          <template v-for="(u, idx) in likers" :key="u.id || idx">
            <span class="clickable-user" @click="$emit('click-author', u.author?.id || u.user_id)">
              {{ u.author?.nickname || u.nickname || '用户' }}
            </span><span v-if="idx < likers.length - 1">、</span>
          </template>
          <span v-if="feed.like_count > likers.length" class="muted"> 等 {{ feed.like_count }} 人赞过</span>
        </div>
      </div>

      <!-- 评论输入 -->
      <div class="comment-editor">
        <div v-if="replyTarget" class="replying-hint">
          <span>回复 @{{ replyTarget.nickname }}</span>
          <button class="text-btn" type="button" @click="cancelReply">取消</button>
        </div>
        <div class="comment-input-row">
          <input
            v-model="commentContent"
            type="text"
            maxlength="500"
            :placeholder="replyTarget ? `回复 @${replyTarget.nickname}…` : '写一条评论…'"
            @keyup.enter="handleComment"
          />
          <button
            class="ui-btn ui-btn-ink ui-btn-sm"
            type="button"
            :disabled="!commentContent.trim() || commenting"
            @click="handleComment"
          >
            {{ commenting ? '发送中' : '发送' }}
          </button>
        </div>
      </div>

      <div v-if="commentsLoading" class="comments-state">加载评论中…</div>
      <div v-else-if="comments.length === 0" class="comments-state">还没有评论，来抢个沙发吧</div>

      <div v-else class="comment-list">
        <div v-for="comment in comments" :key="comment.id" class="comment-item">
          <div class="comment-line">
            <span class="clickable-user" @click="$emit('click-author', comment.user_id)">
              {{ comment.nickname || comment.username || '用户' }}
            </span>
            <span class="comment-body">：{{ comment.content }}</span>
            <span class="comment-ops">
              <button class="op-btn" type="button" @click="startReply(comment)">回复</button>
              <button
                v-if="comment.user_id === currentUserId"
                class="op-btn danger"
                type="button"
                @click="deleteComment(comment.id)"
              >
                删除
              </button>
            </span>
          </div>

          <!-- 楼内回复 -->
          <div v-if="comment.replies && comment.replies.length" class="reply-list">
            <div v-for="reply in comment.replies" :key="reply.id" class="comment-line reply-line">
              <span class="clickable-user" @click="$emit('click-author', reply.user_id)">
                {{ reply.nickname || reply.username || '用户' }}
              </span>
              <span v-if="reply.reply_to_nickname" class="reply-at"> 回复 @{{ reply.reply_to_nickname }}：</span>
              <span v-else>：</span>
              <span class="comment-body">{{ reply.content }}</span>
              <span class="comment-ops">
                <button class="op-btn" type="button" @click="startReply(reply, comment)">回复</button>
                <button
                  v-if="reply.user_id === currentUserId"
                  class="op-btn danger"
                  type="button"
                  @click="deleteComment(reply.id)"
                >
                  删除
                </button>
              </span>
            </div>

            <button
              v-if="comment.reply_count > comment.replies.length"
              class="more-btn-link"
              type="button"
              @click="loadAllReplies(comment)"
            >
              查看全部 {{ comment.reply_count }} 条回复
            </button>
          </div>
        </div>

        <button v-if="commentsHasMore" class="more-btn-link" type="button" @click="loadComments(false)">
          查看更多评论
        </button>
      </div>
    </div>

    <!-- 转发弹窗（支持附言） -->
    <el-dialog
      v-model="repostDialogVisible"
      title="转发动态"
      width="460px"
      append-to-body
      @click.stop
    >
      <el-input
        v-model="repostContent"
        type="textarea"
        :rows="3"
        maxlength="500"
        show-word-limit
        placeholder="说点什么（选填）…"
      />
      <div class="repost-preview">
        <b>@{{ feed.author?.nickname || feed.author?.username }}</b>
        <p>{{ feed.content || '分享了一条图文动态' }}</p>
      </div>
      <template #footer>
        <button class="ui-btn ui-btn-ghost ui-btn-sm" type="button" @click="repostDialogVisible = false">取消</button>
        <button class="ui-btn ui-btn-ink ui-btn-sm" type="button" :disabled="reposting" @click="confirmRepost">
          {{ reposting ? '转发中…' : '确认转发' }}
        </button>
      </template>
    </el-dialog>
  </article>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { feedApi } from '../api'
import { ElMessage, ElMessageBox } from 'element-plus'

const props = defineProps({
  feed: {
    type: Object,
    required: true,
  },
  canDeleteFeed: {
    type: Boolean,
    default: false,
  },
  expandInteractions: {
    type: Boolean,
    default: false,
  },
  fresh: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['like', 'unlike', 'delete', 'click-author', 'click-feed', 'repost-success'])

const router = useRouter()
const userStore = useUserStore()

const showInteractions = ref(props.expandInteractions)
const interactionsLoaded = ref(false)
const commentsLoading = ref(false)
const commentContent = ref('')
const commenting = ref(false)
const comments = ref([])
const commentPage = ref(1)
const commentsHasMore = ref(false)
const likers = ref([])
const replyTarget = ref(null)

const repostDialogVisible = ref(false)
const repostContent = ref('')
const reposting = ref(false)

const currentUserId = computed(() => userStore.userInfo?.id)
const canDelete = computed(
  () => props.canDeleteFeed || (currentUserId.value && Number(props.feed.user_id) === Number(currentUserId.value))
)

// 将正文安全拆分为普通文本、#话题、@提及，避免 v-html XSS
const contentSegments = computed(() => {
  const text = props.feed.content || ''
  if (!text) return []
  const regex = /(#[^\s#]{1,30}|@[A-Za-z0-9_\u4e00-\u9fa5]{1,30})/g
  const result = []
  let lastIndex = 0
  let match
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result.push({ type: 'text', text: text.slice(lastIndex, match.index) })
    }
    const token = match[0]
    if (token.startsWith('#')) {
      result.push({ type: 'tag', text: token, value: token.slice(1) })
    } else {
      result.push({ type: 'at', text: token, value: token.slice(1) })
    }
    lastIndex = regex.lastIndex
  }
  if (lastIndex < text.length) {
    result.push({ type: 'text', text: text.slice(lastIndex) })
  }
  return result
})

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

function mediaClass(count) {
  if (count === 1) return 'n1'
  if (count === 2) return 'n2'
  if (count === 3) return 'n3'
  return 'n-grid'
}

onMounted(async () => {
  if (props.expandInteractions) {
    await ensureInteractionsLoaded()
  }
})

watch(
  () => props.feed.like_count,
  async (count) => {
    if (!showInteractions.value) return
    try {
      if ((count || 0) > 0) await loadLikers()
      else likers.value = []
    } catch {
      // handled by interceptor
    }
  }
)

async function ensureInteractionsLoaded() {
  if (interactionsLoaded.value) return
  interactionsLoaded.value = true
  commentsLoading.value = true
  try {
    const tasks = []
    if ((props.feed.like_count || 0) > 0) tasks.push(loadLikers())
    if ((props.feed.comment_count || 0) > 0) tasks.push(loadComments(true))
    await Promise.all(tasks)
  } catch {
    // handled by interceptor
  } finally {
    commentsLoading.value = false
  }
}

async function toggleInteractions() {
  showInteractions.value = !showInteractions.value
  if (showInteractions.value) {
    await ensureInteractionsLoaded()
  }
}

async function loadLikers() {
  const res = await feedApi.getLikers(props.feed.id, 1, 20)
  likers.value = res.data.list || []
}

async function loadComments(reset = false) {
  if (reset) commentPage.value = 1
  const res = await feedApi.getComments(props.feed.id, commentPage.value, 10)
  const list = res.data.list || []
  comments.value = commentPage.value === 1 ? list : [...comments.value, ...list]
  commentsHasMore.value = !!res.data.has_more
  if (res.data.has_more) commentPage.value += 1
}

async function handleComment() {
  const content = commentContent.value.trim()
  if (!content || commenting.value) return

  commenting.value = true
  try {
    await feedApi.addComment(props.feed.id, content, replyTarget.value?.commentId || 0)
    commentContent.value = ''
    replyTarget.value = null
    props.feed.comment_count = (props.feed.comment_count || 0) + 1
    await loadComments(true)
    ElMessage.success('评论成功')
  } catch {
    // handled by interceptor
  } finally {
    commenting.value = false
  }
}

async function deleteComment(commentId) {
  try {
    await feedApi.deleteComment(props.feed.id, commentId)
    props.feed.comment_count = Math.max((props.feed.comment_count || 0) - 1, 0)
    await loadComments(true)
    ElMessage.success('评论已删除')
  } catch {
    // handled by interceptor
  }
}

function startReply(target, rootComment) {
  replyTarget.value = {
    commentId: target.id,
    rootId: rootComment ? rootComment.id : target.id,
    nickname: target.nickname || target.username || '用户',
  }
}

function cancelReply() {
  replyTarget.value = null
}

async function loadAllReplies(comment) {
  try {
    const res = await feedApi.getCommentReplies(props.feed.id, comment.id, 1, 50)
    comment.replies = res.data.list || []
    if (res.data.total !== undefined) comment.reply_count = res.data.total
  } catch {
    // handled by interceptor
  }
}

function handleLikeAction() {
  if (props.feed.is_liked) {
    emit('unlike', props.feed.id)
  } else {
    emit('like', props.feed.id)
  }
}

function openRepostDialog() {
  repostContent.value = ''
  repostDialogVisible.value = true
}

async function confirmRepost() {
  if (reposting.value) return
  reposting.value = true
  try {
    await feedApi.repost({
      original_id: props.feed.id,
      content: repostContent.value.trim(),
    })
    props.feed.share_count = (props.feed.share_count || 0) + 1
    repostDialogVisible.value = false
    ElMessage.success('转发成功')
    emit('repost-success')
  } catch {
    // handled by interceptor
  } finally {
    reposting.value = false
  }
}

function copyFeedLink() {
  const url = `${window.location.origin}/feed/${props.feed.id}`
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(
      () => ElMessage.success('链接已复制'),
      () => ElMessage.info(url)
    )
  } else {
    ElMessage.info(url)
  }
}

function handleMoreCommand(cmd) {
  if (cmd === 'detail') {
    emit('click-feed', props.feed.id)
  } else if (cmd === 'copy') {
    copyFeedLink()
  } else if (cmd === 'delete') {
    ElMessageBox.confirm('确定删除这条动态吗？', '提示', { type: 'warning' })
      .then(() => emit('delete', props.feed.id))
      .catch(() => {})
  }
}

function searchTag(keyword) {
  router.push({ path: '/search_result', query: { keyword, type: 'feeds' } })
}

function formatTime(timeStr) {
  if (!timeStr) return ''
  const date = new Date(timeStr)
  const now = new Date()
  const diff = (now - date) / 1000

  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`

  const thisYear = now.getFullYear() === date.getFullYear()
  if (thisYear) return `${date.getMonth() + 1}月${date.getDate()}日`
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}
</script>

<style scoped>
.post {
  padding: 18px 18px 10px;
  margin-bottom: 12px;
  transition: box-shadow var(--dur-fast) var(--ease);
}

.post:hover {
  box-shadow: var(--shadow-2);
}

.post.fresh {
  animation: fresh-in 0.6s var(--ease);
}

@keyframes fresh-in {
  from {
    opacity: 0;
    transform: translateY(-10px);
    background: var(--accent-soft);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.post-hd {
  display: flex;
  align-items: center;
  gap: 12px;
}

.av-trigger {
  cursor: pointer;
  flex-shrink: 0;
}

.post-avatar {
  background: linear-gradient(135deg, #3a3a40 0%, #111113 100%);
  color: #fff;
  font-weight: 700;
}

.meta {
  flex: 1;
  min-width: 0;
  line-height: 1.35;
  cursor: pointer;
}

.name-line {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
}

.name-line b {
  font-weight: 700;
  font-size: 15px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta:hover .name-line b {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.verified-ic {
  color: var(--brand-linked);
  font-size: 15px;
  flex-shrink: 0;
}

.meta > span {
  display: block;
  font-size: 12px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.more-btn {
  width: 34px;
  height: 34px;
}

.danger-text {
  color: var(--accent);
}

/* 正文 */
.post-text {
  margin: 12px 0;
  font-size: 15px;
  line-height: 1.7;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
  cursor: pointer;
}

.text-tag {
  color: var(--brand-linked);
  font-weight: 500;
  cursor: pointer;
}

.text-tag:hover {
  text-decoration: underline;
}

.text-at {
  font-weight: 600;
  color: var(--text-primary);
}

/* 媒体网格（1/2/3 图黄金比例 + 4-9 九宫格） */
.media {
  display: grid;
  gap: 4px;
  border-radius: var(--r-md);
  overflow: hidden;
  margin-bottom: 10px;
}

.media-img {
  width: 100%;
  height: 100%;
  background: var(--surface-sunken);
  display: block;
}

.media.n1 {
  aspect-ratio: 16 / 10;
  max-height: 400px;
}

.media.n2 {
  grid-template-columns: 1fr 1fr;
  aspect-ratio: 2 / 1;
}

.media.n3 {
  grid-template-columns: 2fr 1fr;
  grid-template-rows: 1fr 1fr;
  aspect-ratio: 16 / 10;
}

.media.n3 .media-img:first-child {
  grid-row: span 2;
}

.media.n-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.media.n-grid .media-img {
  aspect-ratio: 1;
}

.video-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
}

.feed-video {
  width: 100%;
  max-height: 380px;
  border-radius: var(--r-md);
  background: #111113;
}

/* 引用转发盒 */
.quote {
  border: 1px solid var(--border-strong);
  border-radius: var(--r-md);
  padding: 12px 14px;
  margin-bottom: 10px;
  background: var(--surface-base);
  cursor: pointer;
  transition: border-color var(--dur-fast) var(--ease);
}

.quote:hover {
  border-color: var(--text-tertiary);
}

.quote-deleted {
  font-size: 13px;
  color: var(--text-tertiary);
  cursor: default;
}

.q-hd {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.q-avatar {
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-size: 11px;
}

.q-hd b {
  font-weight: 600;
  color: var(--text-primary);
}

.q-hd b:hover {
  text-decoration: underline;
}

.q-handle {
  color: var(--text-tertiary);
  font-size: 12px;
}

.quote p {
  font-size: 14px;
  color: var(--text-secondary);
  margin-top: 6px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.quote-media {
  margin-top: 8px;
  margin-bottom: 0;
}

.quote-video {
  margin-top: 8px;
  margin-bottom: 0;
}

/* 底部操作栏 */
.actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0 -8px;
}

.act {
  border: 0;
  background: transparent;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 11px;
  border-radius: var(--r-pill);
  color: var(--text-tertiary);
  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
}

.act .el-icon {
  font-size: 17px;
  transition: transform 0.35s var(--spring);
}

.act:hover {
  background: var(--surface-sunken);
  color: var(--text-primary);
}

.act.active {
  color: var(--text-primary);
  background: var(--surface-sunken);
}

.act.like.on {
  color: var(--accent);
}

.act.like.on .el-icon {
  animation: heart-pop 0.42s var(--spring);
}

.act.share {
  margin-left: auto;
}

@keyframes heart-pop {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.35);
  }
  100% {
    transform: scale(1);
  }
}

/* 展开互动面板 */
.interactions-panel {
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
}

.likes-bar {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 12px;
  margin-bottom: 10px;
  border-radius: var(--r-input);
  background: var(--surface-base);
  font-size: 13px;
  line-height: 1.5;
}

.heart-ic {
  color: var(--accent);
  margin-top: 3px;
  flex-shrink: 0;
}

.muted {
  color: var(--text-tertiary);
}

.comment-editor {
  margin-bottom: 10px;
}

.replying-hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 6px;
  padding: 0 4px;
}

.text-btn {
  border: 0;
  background: transparent;
  color: var(--text-tertiary);
  font-size: 12px;
  cursor: pointer;
}

.text-btn:hover {
  color: var(--text-primary);
}

.comment-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 14px;
  border-radius: var(--r-pill);
  background: var(--surface-base);
  border: 1px solid var(--border-subtle);
  transition: border-color var(--dur-fast) var(--ease);
}

.comment-input-row:focus-within {
  border-color: var(--border-strong);
}

.comment-input-row input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  font-size: 13.5px;
  height: 32px;
}

.comment-input-row input::placeholder {
  color: var(--text-tertiary);
}

.comments-state {
  text-align: center;
  padding: 10px 0 6px;
  font-size: 12.5px;
  color: var(--text-tertiary);
}

.comment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 6px;
}

.comment-line {
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--text-primary);
}

.comment-body {
  color: var(--text-secondary);
  word-break: break-word;
}

.clickable-user {
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
}

.clickable-user:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.comment-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: 8px;
}

.op-btn {
  border: 0;
  background: transparent;
  color: var(--text-tertiary);
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}

.op-btn:hover {
  color: var(--brand-linked);
}

.op-btn.danger:hover {
  color: var(--accent);
}

.reply-list {
  margin-top: 6px;
  padding-left: 12px;
  border-left: 2px solid var(--border-strong);
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.reply-at {
  color: var(--text-tertiary);
}

.more-btn-link {
  align-self: flex-start;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 0;
}

.more-btn-link:hover {
  color: var(--text-primary);
}

/* 转发弹窗预览 */
.repost-preview {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: var(--r-input);
  background: var(--surface-base);
  border: 1px solid var(--border-subtle);
  font-size: 13px;
}

.repost-preview b {
  display: block;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.repost-preview p {
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
