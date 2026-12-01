<template>
  <AuthShell>
    <header class="auth-header">
      <h1 class="auth-heading">欢迎回来</h1>
      <p class="auth-subtitle">登录后继续浏览你的时间线</p>
    </header>

    <div class="ui-seg auth-mode-seg" role="tablist">
      <button type="button" class="on">登录</button>
      <button type="button" @click="router.push('/register')">注册</button>
    </div>

    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      size="large"
      @submit.prevent="handleLogin"
    >
      <el-form-item label="用户名" prop="username">
        <el-input
          v-model="form.username"
          placeholder="请输入用户名"
          prefix-icon="User"
          autocomplete="username"
        />
      </el-form-item>

      <el-form-item prop="password">
        <template #label>
          <div class="label-row">
            <span>密码</span>
            <router-link to="/forgot" class="forgot-link">忘记密码？</router-link>
          </div>
        </template>
        <el-input
          v-model="form.password"
          type="password"
          placeholder="至少 6 位"
          prefix-icon="Lock"
          autocomplete="current-password"
          show-password
        />
      </el-form-item>

      <label class="remember-row">
        <input v-model="form.remember" type="checkbox" />
        <span>7 天内自动登录</span>
      </label>

      <el-form-item class="submit-item">
        <el-button type="primary" native-type="submit" class="submit-btn" :loading="loading">
          {{ loading ? '正在进入' : '登录' }}
        </el-button>
      </el-form-item>
    </el-form>

    <div class="auth-footer">
      还没有账号？ <router-link to="/register" class="auth-link">立即注册</router-link>
    </div>
  </AuthShell>
</template>

<script setup>
import AuthShell from '../components/AuthShell.vue'
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { ElMessage } from 'element-plus'

const router = useRouter()
const userStore = useUserStore()
const formRef = ref(null)
const loading = ref(false)

const form = reactive({
  username: '',
  password: '',
  remember: true,
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

async function handleLogin() {
  if (loading.value) return
  loading.value = true
  try {
    await formRef.value.validate()
    await userStore.login(form.username.trim(), form.password, form.remember)
    ElMessage.success('登录成功')
    router.push('/')
  } catch (e) {
    // error handled by interceptor
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.label-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.forgot-link {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-secondary);
  transition: color var(--dur-fast) var(--ease);
}

.forgot-link:hover {
  color: var(--text-primary);
}

.remember-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
  margin: 2px 0 4px;
  cursor: pointer;
  user-select: none;
}

.remember-row input {
  accent-color: var(--ink);
  width: 16px;
  height: 16px;
  cursor: pointer;
}
</style>
