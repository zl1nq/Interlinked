<template>
  <div v-if="user" class="profile">
    <!-- 顶部封面 + 头像 + 资料卡 -->
    <section class="card p-head">
      <div class="p-cover" aria-hidden="true"></div>

      <div class="p-body">
        <el-avatar :size="isNarrowScreen ? 88 : 112" :src="user.avatar || ''" class="p-av">
          {{ (user.nickname || user.username || 'U').charAt(0) }}
        </el-avatar>

        <div class="p-actions">
          <template v-if="isMe">
            <button class="ui-btn ui-btn-ghost ui-btn-sm" type="button" @click="openProfileEditDialog">
              <el-icon><Edit /></el-icon>
              <span>编辑资料</span>
            </button>

            <el-dropdown trigger="click" placement="bottom-end" @command="handleAccountCommand">
              <button class="ui-btn ui-btn-ghost ui-btn-sm" type="button">
                <el-icon><Setting /></el-icon>
                <span class="hide-xs">账号安全</span>
              </button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="password">修改密码</el-dropdown-item>
                  <el-dropdown-item command="email">
                    {{ emailMode === 'change' ? '更换邮箱' : '绑定邮箱' }}
                  </el-dropdown-item>
                  <el-dropdown-item command="logout" divided>
                    <span class="danger-text">退出登录</span>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>

          <template v-else>
            <button
              class="ui-btn ui-btn-sm"
              :class="user.is_followed ? 'ui-btn-soft' : 'ui-btn-ink'"
              type="button"
              :disabled="followLoading"
              @click="handleFollowToggle"
            >
              {{ user.is_followed ? '已关注' : '关注' }}
            </button>
            <button class="ui-btn ui-btn-ghost ui-btn-sm" type="button" @click="goToChat">
              <el-icon><ChatDotRound /></el-icon>
              <span>私信</span>
            </button>
          </template>

          <button class="ui-icon-btn share-btn" type="button" title="复制主页链接" aria-label="复制主页链接" @click="copyProfileLink">
            <el-icon><Share /></el-icon>
          </button>
        </div>

        <div class="name-row">
          <h2>{{ user.nickname || user.username }}</h2>
          <el-icon v-if="user.is_big_v" class="verified-ic" title="认证创作者"><CircleCheckFilled /></el-icon>
        </div>
        <div class="handle">@{{ user.username }}</div>
        <p class="bio" :class="{ empty: !user.bio }">
          {{ user.bio || '还没有简介，快来认识一下 TA 吧' }}
        </p>

        <div class="p-stats">
          <div class="stat">
            <b>{{ feedTotal }}</b>
            <span>动态</span>
          </div>
          <div class="stat clickable" @click="showFollowing">
            <b>{{ user.follow_count }}</b>
            <span>关注</span>
          </div>
          <div class="stat clickable" @click="showFollowers">
            <b>{{ user.follower_count }}</b>
            <span>粉丝</span>
          </div>
          <div v-if="isMe" class="stat clickable" @click="showVisits">
            <b>{{ visitTotal }}</b>
            <span>访客</span>
          </div>
        </div>
      </div>

      <div class="p-tabs" role="tablist">
        <button type="button" :class="{ on: activeTab === 'feeds' }" @click="activeTab = 'feeds'">动态</button>
        <button type="button" :class="{ on: activeTab === 'photos' }" @click="activeTab = 'photos'">
          图片 <span v-if="photoItems.length" class="tab-cnt">{{ photoItems.length }}</span>
        </button>
      </div>
    </section>

    <!-- Tab 1：动态列表 -->
    <section v-if="activeTab === 'feeds'" class="notes-section">
      <div v-if="feedLoading && feeds.length === 0" class="card sk-box">
        <el-skeleton :rows="4" animated />
      </div>

      <div v-else-if="feeds.length === 0" class="card empty-box">
        <div class="empty-ic"><el-icon><Document /></el-icon></div>
        <h4>暂无动态</h4>
        <p>{{ isMe ? '发一条动态记录此刻吧' : 'TA 还没有发布任何动态' }}</p>
        <button v-if="isMe" class="ui-btn ui-btn-ink ui-btn-sm" type="button" @click="router.push('/publish')">发布动态</button>
      </div>

      <template v-else>
        <FeedCard
          v-for="feed in feeds"
          :key="feed.id"
          :feed="feed"
          :can-delete-feed="isMe"
          @like="handleLike"
          @unlike="handleUnlike"
          @delete="handleDelete"
          @click-author="goToProfile"
          @click-feed="goToFeedDetail"
          @repost-success="loadFeeds"
        />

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
          <span v-else-if="feeds.length > 0">没有更多了</span>
        </div>
      </template>
    </section>

    <!-- Tab 2：图片宫格（基于已加载动态提取，零后端依赖） -->
    <section v-else class="photos-section">
      <div v-if="photoItems.length === 0" class="card empty-box">
        <div class="empty-ic"><el-icon><Picture /></el-icon></div>
        <h4>暂无图片</h4>
        <p>{{ feedHasMore ? '可切回动态加载更多后查看' : '还没有发布过带图动态' }}</p>
      </div>

      <div v-else class="p-grid">
        <div v-for="(item, idx) in photoItems" :key="item.url + idx" class="card photo-tile">
          <el-image
            :src="item.url"
            fit="cover"
            class="tile-img"
            :preview-src-list="photoUrlList"
            :initial-index="idx"
            preview-teleported
            lazy
          />
        </div>
      </div>
    </section>

    <!-- 粉丝 / 关注 / 访客列表弹窗 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="480px">
      <div v-if="dialogUsers.length === 0" class="text-center">
        <el-empty :description="dialogTitle + '列表为空'" />
      </div>
      <div v-else class="user-list">
        <div
          v-for="u in dialogUsers"
          :key="u.id"
          class="user-list-item"
          @click="goToProfile(u.id); dialogVisible = false"
        >
          <el-avatar :size="40" :src="u.avatar || ''">{{ (u.nickname || 'U').charAt(0) }}</el-avatar>
          <div class="user-list-info">
            <div class="user-list-name">
              <span>{{ u.nickname || u.username }}</span>
              <el-icon v-if="u.is_big_v" class="verified-ic"><CircleCheckFilled /></el-icon>
            </div>
            <div class="user-list-username">@{{ u.username }}</div>
            <div v-if="dialogTitle === '最近访客' && u.visited_at" class="user-list-visit-time">
              访问于 {{ formatVisitTime(u.visited_at) }}
            </div>
          </div>
        </div>
      </div>
    </el-dialog>

    <!-- 编辑资料弹窗 -->
    <el-dialog v-model="profileEditDialogVisible" title="编辑资料" width="520px">
      <div class="edit-form">
        <div class="edit-avatar-row">
          <el-avatar :size="72" :src="profileForm.avatar || user?.avatar || ''">
            {{ (profileForm.nickname || user?.nickname || 'U').charAt(0) }}
          </el-avatar>
          <el-upload
            class="avatar-uploader"
            :show-file-list="false"
            :auto-upload="false"
            accept="image/*"
            :on-change="handleProfileAvatarSelect"
          >
            <el-button plain round :loading="avatarUploading">更换头像</el-button>
          </el-upload>
        </div>

        <div class="form-label">昵称</div>
        <el-input v-model="profileForm.nickname" maxlength="30" placeholder="请输入昵称" />

        <div class="form-label">个性签名</div>
        <el-input
          v-model="profileForm.bio"
          type="textarea"
          :rows="4"
          maxlength="500"
          show-word-limit
          placeholder="写点介绍自己的一句话吧…"
        />
      </div>

      <template #footer>
        <el-button round @click="profileEditDialogVisible = false">取消</el-button>
        <el-button type="primary" round :loading="profileSaving" @click="saveProfile">保存</el-button>
      </template>
    </el-dialog>

    <!-- 修改密码弹窗 -->
    <el-dialog v-model="passwordDialogVisible" title="修改密码" width="460px" @closed="resetPasswordDialog">
      <el-form ref="passwordFormRef" :model="passwordForm" :rules="passwordRules" label-width="0" size="large">
        <el-form-item prop="oldPassword">
          <el-input v-model="passwordForm.oldPassword" type="password" placeholder="当前密码" prefix-icon="Lock" show-password />
        </el-form-item>
        <el-form-item prop="newPassword">
          <el-input v-model="passwordForm.newPassword" type="password" placeholder="新密码（至少 6 位）" prefix-icon="Lock" show-password />
        </el-form-item>
        <el-form-item prop="confirmPassword">
          <el-input v-model="passwordForm.confirmPassword" type="password" placeholder="确认新密码" prefix-icon="Lock" show-password />
        </el-form-item>
        <el-form-item prop="code">
          <div class="code-input-row">
            <el-input v-model="passwordForm.code" placeholder="6 位数字验证码" prefix-icon="Key" maxlength="6" />
            <el-button class="code-send-btn" :disabled="pwdCountdown > 0" :loading="pwdCodeSending" @click="sendPasswordCode">
              {{ pwdCountdown > 0 ? `${pwdCountdown}s` : '发送验证码' }}
            </el-button>
          </div>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button round @click="passwordDialogVisible = false">取消</el-button>
        <el-button type="primary" round :loading="passwordSubmitting" @click="handleChangePassword">确认修改</el-button>
      </template>
    </el-dialog>

    <!-- 绑定 / 更换邮箱弹窗 -->
    <el-dialog v-model="emailDialogVisible" :title="emailMode === 'change' ? '更换邮箱' : '绑定邮箱'" width="460px" @closed="resetEmailDialog">
      <div class="current-email-line">
        <template v-if="emailMode === 'change'">
          当前邮箱：<span class="current-email">{{ currentUserEmail }}</span>
        </template>
        <template v-else>当前账号尚未绑定邮箱，绑定后可用于找回密码</template>
      </div>

      <el-form ref="emailFormRef" :model="emailForm" :rules="emailFormRules" label-width="0" size="large">
        <el-form-item prop="newEmail">
          <el-input v-model="emailForm.newEmail" placeholder="新邮箱" prefix-icon="Message" />
        </el-form-item>
        <el-form-item v-if="emailMode === 'change'" prop="password">
          <el-input v-model="emailForm.password" type="password" placeholder="当前密码" prefix-icon="Lock" show-password />
        </el-form-item>
        <el-form-item prop="code">
          <div class="code-input-row">
            <el-input v-model="emailForm.code" placeholder="6 位数字验证码" prefix-icon="Key" maxlength="6" />
            <el-button class="code-send-btn" :disabled="emailCodeCountdown > 0" :loading="emailCodeSending" @click="sendEmailChangeCode">
              {{ emailCodeCountdown > 0 ? `${emailCodeCountdown}s` : '发送验证码' }}
            </el-button>
          </div>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button round @click="emailDialogVisible = false">取消</el-button>
        <el-button type="primary" round :loading="emailSubmitting" @click="handleUpdateEmail">
          {{ emailMode === 'change' ? '确认更换' : '确认绑定' }}
        </el-button>
      </template>
    </el-dialog>
  </div>

  <div v-else class="profile">
    <div class="card sk-box">
      <el-skeleton :rows="5" animated />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted, watch, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { userApi, followApi, feedApi, uploadApi } from '../api'
import { ElMessage, ElMessageBox } from 'element-plus'
import FeedCard from '../components/FeedCard.vue'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const user = ref(null)
const activeTab = ref('feeds')
const feeds = ref([])
const feedLoading = ref(false)
const feedLoadingMore = ref(false)
const feedPage = ref(1)
const feedTotal = ref(0)
const feedHasMore = ref(false)
const followLoading = ref(false)
const avatarUploading = ref(false)
const profileEditDialogVisible = ref(false)
const profileSaving = ref(false)
const profileForm = ref({ avatar: '', nickname: '', bio: '' })

const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogUsers = ref([])
const visitTotal = ref(0)

const isMe = computed(() => userStore.userInfo?.id === user.value?.id)

const narrowQuery = window.matchMedia('(max-width: 860px)')
const isNarrowScreen = ref(narrowQuery.matches)

function handleNarrowChange(event) {
  isNarrowScreen.value = event.matches
}

// 从已加载动态提取图片集合用于「图片」Tab
const photoItems = computed(() => {
  const result = []
  for (const feed of feeds.value) {
    if (!feed.images) continue
    try {
      const parsed = JSON.parse(feed.images)
      if (Array.isArray(parsed)) {
        for (const url of parsed) {
          if (url) result.push({ url, feedId: feed.id })
        }
      }
    } catch {
      // ignore
    }
  }
  return result
})

const photoUrlList = computed(() => photoItems.value.map((i) => i.url))

onMounted(() => {
  narrowQuery.addEventListener('change', handleNarrowChange)
  loadProfile()
})

onUnmounted(() => {
  narrowQuery.removeEventListener('change', handleNarrowChange)
  clearInterval(pwdCodeTimer)
  clearInterval(emailCodeTimer)
})

watch(
  () => route.params.id,
  () => {
    activeTab.value = 'feeds'
    loadProfile()
  }
)

async function loadProfile() {
  const userId = route.params.id
  try {
    const res = await userApi.getUserProfile(userId)
    user.value = res.data

    if (userStore.userInfo?.id === user.value?.id) {
      try {
        const visitRes = await userApi.getRecentVisits(1, 1)
        visitTotal.value = visitRes.data.total || 0
      } catch {
        visitTotal.value = 0
      }
    } else {
      visitTotal.value = 0
    }

    loadFeeds()
  } catch {
    // handled by interceptor
  }
}

async function loadFeeds() {
  feedLoading.value = true
  feedPage.value = 1
  try {
    const res = await feedApi.getUserFeeds(user.value.id, 1, 20)
    feeds.value = res.data.list || []
    feedTotal.value = res.data.total
    feedHasMore.value = res.data.has_more
  } catch {
    // handled by interceptor
  } finally {
    feedLoading.value = false
  }
}

async function loadMoreFeeds() {
  feedLoadingMore.value = true
  feedPage.value++
  try {
    const res = await feedApi.getUserFeeds(user.value.id, feedPage.value, 20)
    feeds.value.push(...(res.data.list || []))
    feedHasMore.value = res.data.has_more
  } catch {
    feedPage.value--
  } finally {
    feedLoadingMore.value = false
  }
}

async function handleFollowToggle() {
  followLoading.value = true
  try {
    if (user.value.is_followed) {
      await followApi.unfollow(user.value.id)
      user.value.is_followed = false
      user.value.follower_count = Math.max(0, user.value.follower_count - 1)
      ElMessage.success('已取消关注')
    } else {
      await followApi.follow(user.value.id)
      user.value.is_followed = true
      user.value.follower_count++
      ElMessage.success('关注成功')
    }
  } catch {
    // handled by interceptor
  } finally {
    followLoading.value = false
  }
}

function handleAccountCommand(cmd) {
  if (cmd === 'password') openPasswordDialog()
  else if (cmd === 'email') openEmailDialog()
  else if (cmd === 'logout') confirmLogout()
}

function copyProfileLink() {
  const url = window.location.href
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(
      () => ElMessage.success('主页链接已复制'),
      () => ElMessage.info(url)
    )
  } else {
    ElMessage.info(url)
  }
}

async function showFollowers() {
  dialogTitle.value = '粉丝'
  try {
    const res = await followApi.getFollowers(user.value.id, 1, 50)
    dialogUsers.value = res.data.list || []
    dialogVisible.value = true
  } catch {
    // handled by interceptor
  }
}

async function showFollowing() {
  dialogTitle.value = '关注'
  try {
    const res = await followApi.getFollowing(user.value.id, 1, 50)
    dialogUsers.value = res.data.list || []
    dialogVisible.value = true
  } catch {
    // handled by interceptor
  }
}

async function showVisits() {
  dialogTitle.value = '最近访客'
  try {
    const res = await userApi.getRecentVisits(1, 50)
    visitTotal.value = res.data.total || 0
    dialogUsers.value = (res.data.list || []).map((item) => ({
      ...(item.visitor || {}),
      visited_at: item.visited_at,
    }))
    dialogVisible.value = true
  } catch {
    // handled by interceptor
  }
}

async function handleLike(feedId) {
  try {
    await feedApi.like(feedId)
    const feed = feeds.value.find((f) => f.id === feedId)
    if (feed) {
      feed.is_liked = true
      feed.like_count++
    }
  } catch {
    // handled by interceptor
  }
}

async function handleUnlike(feedId) {
  try {
    await feedApi.unlike(feedId)
    const feed = feeds.value.find((f) => f.id === feedId)
    if (feed) {
      feed.is_liked = false
      feed.like_count = Math.max(0, feed.like_count - 1)
    }
  } catch {
    // handled by interceptor
  }
}

async function handleDelete(feedId) {
  try {
    await feedApi.deleteFeed(feedId)
    feeds.value = feeds.value.filter((f) => f.id !== feedId)
    feedTotal.value = Math.max(0, feedTotal.value - 1)
    ElMessage.success('删除成功')
  } catch {
    // handled by interceptor
  }
}

async function handleProfileAvatarSelect(uploadFile) {
  if (!isMe.value) return
  const rawFile = uploadFile?.raw
  if (!rawFile) return

  avatarUploading.value = true
  try {
    const uploadRes = await uploadApi.uploadImage(rawFile)
    profileForm.value.avatar = uploadRes.data?.url || ''
    ElMessage.success('头像上传成功')
  } catch {
    // handled by interceptor
  } finally {
    avatarUploading.value = false
  }
}

function openProfileEditDialog() {
  profileForm.value = {
    avatar: user.value?.avatar || '',
    nickname: user.value?.nickname || '',
    bio: user.value?.bio || '',
  }
  profileEditDialogVisible.value = true
}

async function saveProfile() {
  profileSaving.value = true
  try {
    const payload = {
      avatar: profileForm.value.avatar,
      nickname: profileForm.value.nickname.trim(),
      bio: profileForm.value.bio.trim(),
    }
    const res = await userApi.updateProfile(payload)
    user.value = res.data
    if (userStore.userInfo?.id === user.value.id) {
      userStore.setUserInfo({ ...userStore.userInfo, ...res.data })
    }
    profileEditDialogVisible.value = false
    ElMessage.success('资料更新成功')
  } catch {
    // handled by interceptor
  } finally {
    profileSaving.value = false
  }
}

function formatVisitTime(timeStr) {
  if (!timeStr) return ''
  const date = new Date(timeStr)
  if (Number.isNaN(date.getTime())) return ''
  const diff = Math.floor((Date.now() - date.getTime()) / 1000)
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function goToProfile(userId) {
  router.push(`/profile/${userId}`)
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

// ==================== 修改密码 ====================
const passwordDialogVisible = ref(false)
const passwordFormRef = ref(null)
const passwordSubmitting = ref(false)
const pwdCodeSending = ref(false)
const pwdCountdown = ref(0)
let pwdCodeTimer = null

const passwordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '', code: '' })

const passwordRules = {
  oldPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 50, message: '密码长度为6-50位', trigger: 'blur' },
    {
      validator: (_, value, cb) =>
        passwordForm.oldPassword && value === passwordForm.oldPassword
          ? cb(new Error('新密码不能与当前密码相同'))
          : cb(),
      trigger: 'blur',
    },
  ],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    {
      validator: (_, value, cb) => (value !== passwordForm.newPassword ? cb(new Error('两次输入的密码不一致')) : cb()),
      trigger: 'blur',
    },
  ],
  code: [
    { required: true, message: '请输入验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '验证码为 6 位数字', trigger: 'blur' },
  ],
}

function openPasswordDialog() {
  passwordForm.oldPassword = ''
  passwordForm.newPassword = ''
  passwordForm.confirmPassword = ''
  passwordForm.code = ''
  passwordDialogVisible.value = true
}

function resetPasswordDialog() {
  passwordFormRef.value?.clearValidate()
}

function startPwdCountdown(seconds = 60) {
  pwdCountdown.value = seconds
  clearInterval(pwdCodeTimer)
  pwdCodeTimer = setInterval(() => {
    pwdCountdown.value -= 1
    if (pwdCountdown.value <= 0) clearInterval(pwdCodeTimer)
  }, 1000)
}

async function sendPasswordCode() {
  pwdCodeSending.value = true
  try {
    await userApi.sendPasswordChangeCode()
    ElMessage.success('验证码已发送，请查收邮箱')
    startPwdCountdown()
  } catch {
    // handled by interceptor
  } finally {
    pwdCodeSending.value = false
  }
}

async function handleChangePassword() {
  try {
    await passwordFormRef.value.validate()
    passwordSubmitting.value = true
    await userApi.updatePassword({
      old_password: passwordForm.oldPassword,
      new_password: passwordForm.newPassword,
      code: passwordForm.code.trim(),
    })
    clearInterval(pwdCodeTimer)
    passwordDialogVisible.value = false
    ElMessage.success('密码修改成功，请重新登录')
    userStore.logout()
    router.push('/login')
  } catch {
    // handled by interceptor / validation
  } finally {
    passwordSubmitting.value = false
  }
}

// ==================== 绑定 / 更换邮箱 ====================
const emailDialogVisible = ref(false)
const emailFormRef = ref(null)
const emailSubmitting = ref(false)
const emailCodeSending = ref(false)
const emailCodeCountdown = ref(0)
let emailCodeTimer = null

const emailMode = computed(() => (userStore.userInfo?.email_verified ? 'change' : 'bind'))
const currentUserEmail = computed(() => userStore.userInfo?.email || '未绑定')

const emailForm = reactive({ newEmail: '', password: '', code: '' })

const emailFormRules = computed(() => ({
  newEmail: [
    { required: true, message: '请输入新邮箱', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' },
    {
      validator: (_, value, cb) =>
        emailMode.value === 'change' && userStore.userInfo?.email && value.trim() === userStore.userInfo.email
          ? cb(new Error('新邮箱与当前邮箱相同'))
          : cb(),
      trigger: 'blur',
    },
  ],
  ...(emailMode.value === 'change' ? { password: [{ required: true, message: '请输入当前密码', trigger: 'blur' }] } : {}),
  code: [
    { required: true, message: '请输入验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '验证码为 6 位数字', trigger: 'blur' },
  ],
}))

function openEmailDialog() {
  emailForm.newEmail = ''
  emailForm.password = ''
  emailForm.code = ''
  emailDialogVisible.value = true
}

function resetEmailDialog() {
  emailFormRef.value?.clearValidate()
}

function startEmailCountdown(seconds = 60) {
  emailCodeCountdown.value = seconds
  clearInterval(emailCodeTimer)
  emailCodeTimer = setInterval(() => {
    emailCodeCountdown.value -= 1
    if (emailCodeCountdown.value <= 0) clearInterval(emailCodeTimer)
  }, 1000)
}

function buildEmailPayload() {
  const payload = { new_email: emailForm.newEmail.trim() }
  if (emailMode.value === 'change') payload.password = emailForm.password
  return payload
}

async function sendEmailChangeCode() {
  try {
    const fields = emailMode.value === 'change' ? ['newEmail', 'password'] : ['newEmail']
    await emailFormRef.value.validateField(fields)
  } catch {
    return
  }

  emailCodeSending.value = true
  try {
    await userApi.sendEmailChangeCode(buildEmailPayload())
    ElMessage.success('验证码已发送，请查收新邮箱')
    startEmailCountdown()
  } catch {
    // handled by interceptor
  } finally {
    emailCodeSending.value = false
  }
}

async function handleUpdateEmail() {
  try {
    await emailFormRef.value.validate()
    emailSubmitting.value = true
    const res = await userApi.updateEmail({ ...buildEmailPayload(), code: emailForm.code.trim() })
    if (res.data) {
      userStore.setUserInfo({ ...(userStore.userInfo || {}), ...res.data })
      if (user.value && Number(user.value.id) === Number(userStore.userInfo.id)) {
        user.value = { ...user.value, email: res.data.email, email_verified: res.data.email_verified }
      }
    }
    clearInterval(emailCodeTimer)
    emailDialogVisible.value = false
    ElMessage.success(emailMode.value === 'change' ? '邮箱更换成功' : '邮箱绑定成功')
  } catch {
    // handled by interceptor / validation
  } finally {
    emailSubmitting.value = false
  }
}

function goToChat() {
  if (!user.value?.id) return
  router.push({
    path: '/messages',
    query: { target: user.value.id, name: user.value.nickname || user.value.username || '私信' },
  })
}

function goToFeedDetail(feedId) {
  if (!feedId) return
  router.push(`/feed/${feedId}`)
}
</script>

<style scoped>
.profile {
  max-width: 860px;
  margin: 0 auto;
  padding-bottom: 24px;
}

.p-head {
  padding: 0;
  overflow: hidden;
  margin-bottom: 16px;
}

.p-cover {
  height: 186px;
  background:
    radial-gradient(60% 100% at 15% 15%, rgba(244, 63, 94, 0.22), transparent 65%),
    radial-gradient(55% 100% at 88% 85%, rgba(37, 99, 235, 0.24), transparent 65%),
    linear-gradient(135deg, #171922 0%, #242838 55%, #16181f 100%);
}

.p-body {
  padding: 0 24px 20px;
  position: relative;
  display: flow-root;
}

.p-av {
  border: 4px solid var(--surface-raised);
  margin-top: -56px;
  background: linear-gradient(135deg, #3a3a40, #111113);
  color: #fff;
  font-size: 32px;
  font-weight: 800;
  box-shadow: var(--shadow-2);
}

.p-actions {
  position: absolute;
  right: 24px;
  top: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.share-btn {
  width: 32px;
  height: 32px;
  border: 1px solid var(--border-strong);
}

.danger-text {
  color: var(--accent);
}

.name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
}

.name-row h2 {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text-primary);
}

.verified-ic {
  color: var(--brand-linked);
  font-size: 18px;
}

.handle {
  color: var(--text-tertiary);
  font-size: 13.5px;
}

.bio {
  margin-top: 10px;
  max-width: 62ch;
  color: var(--text-secondary);
  line-height: 1.65;
  white-space: pre-wrap;
}

.bio.empty {
  color: var(--text-tertiary);
}

.p-stats {
  display: flex;
  gap: 28px;
  margin-top: 16px;
  flex-wrap: wrap;
}

.stat b {
  font-size: 18px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  margin-right: 4px;
  color: var(--text-primary);
}

.stat span {
  color: var(--text-tertiary);
  font-size: 13px;
}

.stat.clickable {
  cursor: pointer;
}

.stat.clickable:hover b {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.p-tabs {
  display: flex;
  gap: 6px;
  border-top: 1px solid var(--border-subtle);
  padding: 6px 16px 0;
}

.p-tabs button {
  border: 0;
  background: transparent;
  height: 44px;
  padding: 0 14px;
  font-family: inherit;
  font-weight: 600;
  font-size: 14px;
  color: var(--text-tertiary);
  position: relative;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.p-tabs button.on {
  color: var(--text-primary);
}

.p-tabs button.on::after {
  content: '';
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 0;
  height: 3px;
  border-radius: 3px;
  background: var(--ink);
}

.tab-cnt {
  font-size: 11.5px;
  color: var(--text-tertiary);
  font-weight: 500;
}

/* 图片宫格 */
.p-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.photo-tile {
  padding: 0;
  margin-bottom: 0;
  overflow: hidden;
  border-radius: var(--r-md);
}

.tile-img {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  background: var(--surface-sunken);
}

.sk-box {
  padding: 24px;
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
}

.empty-box p {
  color: var(--text-tertiary);
  margin: 6px 0 16px;
}

.load-more {
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
  padding: 12px 0 28px;
}

/* 弹窗样式 */
.user-list {
  max-height: 380px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.user-list-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: var(--r-input);
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease);
}

.user-list-item:hover {
  background: var(--surface-sunken);
}

.user-list-name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
  color: var(--text-primary);
}

.user-list-username {
  font-size: 12px;
  color: var(--text-tertiary);
}

.user-list-visit-time {
  font-size: 11.5px;
  color: var(--text-tertiary);
  margin-top: 2px;
}

.edit-avatar-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.form-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 12px 0 6px;
}

.code-input-row {
  width: 100%;
  display: flex;
  gap: 8px;
}

.code-send-btn {
  flex-shrink: 0;
}

.current-email-line {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: var(--r-input);
  background: var(--surface-base);
}

.current-email {
  font-weight: 600;
  color: var(--text-primary);
}

@media (max-width: 860px) {
  .p-cover {
    height: 136px;
  }

  .p-body {
    padding: 0 16px 18px;
  }

  .p-av {
    margin-top: -44px;
  }

  .p-actions {
    right: 16px;
    top: 12px;
  }

  .hide-xs {
    display: none;
  }

  .p-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
}
</style>
