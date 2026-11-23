<template>
  <AuthShell>
    <header class="auth-header">
      <h1 class="auth-heading">欢迎回来</h1>
      <p class="auth-subtitle">登录你的 InterLinked 账号，继续探索精彩动态</p>
    </header>

    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="handleLogin">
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
          placeholder="请输入密码"
          prefix-icon="Lock"
          autocomplete="current-password"
          show-password
        />
      </el-form-item>

      <el-form-item class="submit-item">
        <el-button type="primary" native-type="submit" class="submit-btn" :loading="loading">
          登录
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
    await userStore.login(form.username, form.password)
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
  color: var(--text-tertiary);
  transition: color var(--dur-fast) var(--ease);
}

.forgot-link:hover {
  color: var(--accent);
}
</style>
