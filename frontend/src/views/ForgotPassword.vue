<template>
  <AuthShell>
    <header class="auth-header">
      <div class="step-indicator">
        <span class="step-pill" :class="{ active: step === 1 }">1. 验证邮箱</span>
        <span class="step-sep">/</span>
        <span class="step-pill" :class="{ active: step === 2 }">2. 重置密码</span>
      </div>
      <h1 class="auth-heading">{{ step === 1 ? '找回密码' : '设置新密码' }}</h1>
      <p class="auth-subtitle">
        {{ step === 1 ? '输入注册时绑定的邮箱，我们会发送 6 位验证码' : '输入邮箱验证码并设置你的新密码' }}
      </p>
    </header>

    <template v-if="step === 1">
      <el-form ref="emailFormRef" :model="emailForm" :rules="emailRules" label-position="top" size="large" @submit.prevent>
        <el-form-item label="绑定邮箱" prop="email">
          <el-input
            v-model="emailForm.email"
            placeholder="请输入注册时绑定的邮箱"
            prefix-icon="Message"
            autocomplete="email"
            @keyup.enter="sendCode"
          />
        </el-form-item>
        <el-form-item class="submit-item">
          <el-button type="primary" class="submit-btn" :loading="sending" @click="sendCode">
            发送验证码
          </el-button>
        </el-form-item>
      </el-form>
    </template>

    <template v-else>
      <div class="verified-banner">
        <span class="verified-label">验证码已发送（10 分钟内有效）</span>
        <span class="code-email">{{ emailForm.email }}</span>
      </div>

      <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-position="top" size="large" @submit.prevent>
        <el-form-item label="邮箱验证码" prop="code">
          <el-input
            v-model="resetForm.code"
            placeholder="请输入 6 位数字验证码"
            prefix-icon="Key"
            maxlength="6"
            inputmode="numeric"
            autocomplete="one-time-code"
          />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input
            v-model="resetForm.newPassword"
            type="password"
            placeholder="至少 6 位字符"
            prefix-icon="Lock"
            autocomplete="new-password"
            show-password
          />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input
            v-model="resetForm.confirmPassword"
            type="password"
            placeholder="请再次输入新密码"
            prefix-icon="Lock"
            autocomplete="new-password"
            show-password
          />
        </el-form-item>
        <el-form-item class="submit-item">
          <el-button type="primary" class="submit-btn" :loading="resetting" @click="handleReset">
            重置密码
          </el-button>
        </el-form-item>
      </el-form>

      <div class="step2-actions">
        <el-button text class="secondary-text-btn" :disabled="countdown > 0" :loading="resending" @click="resendCode">
          {{ countdown > 0 ? `${countdown}s 后可重新发送` : '重新发送验证码' }}
        </el-button>
        <el-button text class="secondary-text-btn" @click="backToEmail">更换邮箱</el-button>
      </div>
    </template>

    <div class="auth-footer">
      想起密码了？ <router-link to="/login" class="auth-link">返回登录</router-link>
    </div>
  </AuthShell>
</template>

<script setup>
import AuthShell from '../components/AuthShell.vue'
import { ref, reactive, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { authApi } from '../api'
import { ElMessage } from 'element-plus'

const router = useRouter()
const step = ref(1)

const emailFormRef = ref(null)
const emailForm = reactive({ email: '' })
const emailRules = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' },
  ],
}

const resetFormRef = ref(null)
const resetForm = reactive({
  code: '',
  newPassword: '',
  confirmPassword: '',
})

const validateConfirmPassword = (rule, value, callback) => {
  if (value !== resetForm.newPassword) {
    callback(new Error('两次输入的密码不一致'))
  } else {
    callback()
  }
}

const resetRules = {
  code: [
    { required: true, message: '请输入验证码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '验证码为 6 位数字', trigger: 'blur' },
  ],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 50, message: '密码长度为6-50位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' },
  ],
}

const sending = ref(false)
const resetting = ref(false)
const resending = ref(false)
const countdown = ref(0)
let timer = null

function startCountdown(seconds = 60) {
  countdown.value = seconds
  clearInterval(timer)
  timer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) clearInterval(timer)
  }, 1000)
}

onUnmounted(() => {
  clearInterval(timer)
})

// 防账号枚举：无论邮箱是否注册，接口都返回成功，前端不做存在性预判
async function sendCode() {
  try {
    await emailFormRef.value.validate()
    sending.value = true
    await authApi.sendEmailCode({ scene: 'forgot_password', email: emailForm.email.trim() })
    ElMessage.success('验证码已发送，请查收邮箱')
    step.value = 2
    startCountdown()
  } catch (e) {
    // error handled by interceptor / validation
  } finally {
    sending.value = false
  }
}

async function resendCode() {
  resending.value = true
  try {
    await authApi.sendEmailCode({ scene: 'forgot_password', email: emailForm.email.trim() })
    ElMessage.success('验证码已重新发送')
    startCountdown()
  } catch (e) {
    // error handled by interceptor
  } finally {
    resending.value = false
  }
}

async function handleReset() {
  try {
    await resetFormRef.value.validate()
    resetting.value = true
    await authApi.resetPassword({
      email: emailForm.email.trim(),
      code: resetForm.code.trim(),
      new_password: resetForm.newPassword,
    })
    ElMessage.success('密码重置成功，请使用新密码登录')
    router.push('/login')
  } catch (e) {
    // error handled by interceptor / validation
  } finally {
    resetting.value = false
  }
}

function backToEmail() {
  step.value = 1
  clearInterval(timer)
  countdown.value = 0
}
</script>

<style scoped>
.step-indicator {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-tertiary);
}

.step-pill {
  transition: color var(--dur-fast) var(--ease);
}

.step-pill.active {
  color: var(--text-primary);
}

.step-sep {
  color: var(--border-strong);
}

.verified-banner {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
  margin-bottom: 20px;
  border-radius: 12px;
  background: var(--surface-sunken);
  border: 1px solid var(--border-subtle);
}

.verified-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-tertiary);
}

.code-email {
  overflow-wrap: anywhere;
  color: var(--text-primary);
  font-size: 13.5px;
  font-weight: 600;
}

.step2-actions {
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.secondary-text-btn {
  font-size: 13px;
  color: var(--text-secondary);
}

.secondary-text-btn:hover:not(:disabled) {
  color: var(--text-primary);
}
</style>
