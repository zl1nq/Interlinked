<template>
  <main class="auth-shell">
    <!-- 左侧墨黑品牌展示区（桌面端显示，呼应推拉 Feed + WebSocket + Outbox） -->
    <section class="auth-visual" aria-label="InterLinked 品牌展示">
      <div class="glow glow-a" aria-hidden="true"></div>
      <div class="glow glow-b" aria-hidden="true"></div>

      <div class="brand-wordmark visual-brand">
        <span class="brand-inter">Inter</span><span class="brand-linked">Linked</span>
      </div>

      <div class="auth-copy">
        <h1>
          关注的人一更新，<br />
          你<em>马上</em>就能看到。
        </h1>
        <p>动态、私信和互动通知实时送达，不用反复刷新。</p>
      </div>

      <!-- 迷你组件舞台：动态 / 通知 / 实时私信 -->
      <div class="stage" aria-hidden="true">
        <div class="float f1" :class="{ entered: !animateEntrance }">
          <div class="mini-post">
            <div class="mp-hd">
              <span class="mp-av mp-av-1">P</span>
              <div>
                <b>panda</b>
                <span>刚刚</span>
              </div>
            </div>
            <p>周末去了趟海边，风很大，人很少。</p>
            <div class="mp-photo">
              <div class="mp-sun"></div>
              <div class="mp-wave wave-1"></div>
              <div class="mp-wave wave-2"></div>
            </div>
            <div class="mp-ft">
              <span class="liked">
                <el-icon><StarFilled /></el-icon>
                128
              </span>
              <span>
                <el-icon><ChatDotRound /></el-icon>
                24
              </span>
              <span>
                <el-icon><Share /></el-icon>
                6
              </span>
            </div>
          </div>
        </div>

        <div class="float f2" :class="{ entered: !animateEntrance }">
          <div class="mini-toast">
            <div class="mt-ic">
              <el-icon><StarFilled /></el-icon>
            </div>
            <div>
              <b>zl1nq</b> 赞了你的动态
              <small>2 秒前</small>
            </div>
          </div>
        </div>

        <div class="float f3" :class="{ entered: !animateEntrance }">
          <div class="mini-chat">
            <div class="mc-b">晚上一起看展吗？</div>
            <div class="mc-b me">好啊，七点见</div>
            <div class="mc-typing">
              <i></i><i></i><i></i>
            </div>
          </div>
        </div>
      </div>

      <footer class="auth-foot">
        <span><el-icon><Promotion /></el-icon>推拉混合时间线</span>
        <span><el-icon><ChatLineRound /></el-icon>WebSocket 实时私信</span>
        <span><el-icon><CircleCheck /></el-icon>Outbox 可靠投递</span>
      </footer>
    </section>

    <!-- 右侧专注表单区 -->
    <section class="auth-panel">
      <div class="auth-form-wrap" :class="{ 'panel-enter': animateEntrance }">
        <div class="brand-wordmark mobile-brand">
          <span class="brand-inter">Inter</span><span class="brand-linked">Linked</span>
        </div>

        <slot />
      </div>
    </section>
  </main>
</template>

<script>
// 登录、注册、找回密码之间切换时，不重复播放入场动画
let hasEntered = false
</script>

<script setup>
const animateEntrance = !hasEntered
hasEntered = true
</script>

<style scoped>
.auth-shell {
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  background: var(--surface-raised);
  color: var(--text-primary);
}

/* ==================== 左侧墨黑展示区 ==================== */
.auth-visual {
  position: relative;
  overflow: hidden;
  background: #0f0f12;
  color: #f2f3f5;
  padding: 44px 56px;
  display: flex;
  flex-direction: column;
}

.visual-brand {
  position: relative;
  font-size: 26px;
  z-index: 1;
}

.glow {
  position: absolute;
  width: 520px;
  height: 520px;
  border-radius: 50%;
  filter: blur(90px);
  opacity: 0.35;
  pointer-events: none;
}

.glow-a {
  background: #f43f5e;
  right: -160px;
  top: -120px;
}

.glow-b {
  background: #2563eb;
  left: -200px;
  bottom: -220px;
  opacity: 0.28;
}

.auth-copy {
  margin-top: 56px;
  position: relative;
  z-index: 1;
  max-width: 460px;
}

.auth-copy h1 {
  font-size: clamp(32px, 3.2vw, 44px);
  line-height: 1.16;
  letter-spacing: -0.025em;
  font-weight: 800;
  color: #f6f7f9;
}

.auth-copy h1 em {
  font-style: normal;
  color: #f43f5e;
}

.auth-copy p {
  margin-top: 16px;
  color: #a3a7b0;
  font-size: 15px;
  max-width: 38ch;
  line-height: 1.65;
}

/* 悬浮迷你卡片舞台 */
.stage {
  position: relative;
  flex: 1;
  margin-top: 36px;
  min-height: 310px;
  z-index: 1;
}

.float {
  position: absolute;
  background: #1a1b20;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 18px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
  color: #e8eaee;
  opacity: 0;
  animation: float-in 0.85s var(--ease) forwards, float-bob 6s ease-in-out infinite;
}

.float.entered {
  opacity: 1;
  animation: float-bob 6s ease-in-out infinite;
}

.float.f1 {
  left: 0;
  top: 0;
  width: 286px;
  animation-delay: 0.15s, 1s;
}

.float.f2 {
  left: 262px;
  top: 38px;
  width: 250px;
  z-index: 2;
  animation-delay: 0.55s, 1.4s;
}

.float.f3 {
  left: 294px;
  top: 146px;
  width: 238px;
  z-index: 1;
  animation-delay: 0.95s, 1.8s;
}

@keyframes float-in {
  from {
    opacity: 0;
    transform: translateY(22px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes float-bob {
  0%,
  100% {
    translate: 0 0;
  }
  50% {
    translate: 0 -8px;
  }
}

.mini-post {
  padding: 14px;
}

.mp-hd {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.mp-av {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 12px;
  color: #fff;
  background: linear-gradient(135deg, #f43f5e, #2563eb);
  flex-shrink: 0;
}

.mp-hd b {
  display: block;
  font-weight: 600;
  line-height: 1.25;
}

.mp-hd span {
  display: block;
  color: #8b8f99;
  font-size: 11.5px;
}

.mini-post p {
  font-size: 13px;
  margin: 10px 0;
  color: #cfd2d8;
}

.mp-photo {
  position: relative;
  height: 112px;
  border-radius: 12px;
  overflow: hidden;
  background: linear-gradient(160deg, #1d3557 0%, #3b5998 48%, #f4a261 100%);
}

.mp-sun {
  position: absolute;
  right: 26px;
  top: 22px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 241, 214, 0.9);
  box-shadow: 0 0 28px rgba(255, 220, 170, 0.8);
}

.mp-wave {
  position: absolute;
  left: -10%;
  right: -10%;
  border-radius: 50%;
}

.wave-1 {
  bottom: -24px;
  height: 52px;
  background: rgba(15, 23, 42, 0.45);
}

.wave-2 {
  bottom: -34px;
  height: 48px;
  background: rgba(15, 23, 42, 0.72);
}

.mp-ft {
  display: flex;
  gap: 16px;
  margin-top: 10px;
  color: #8b8f99;
  font-size: 12px;
}

.mp-ft span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.mp-ft .liked {
  color: #f43f5e;
}

.mini-toast {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  font-size: 13px;
}

.mt-ic {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(244, 63, 94, 0.15);
  color: #f43f5e;
  display: grid;
  place-items: center;
  font-size: 15px;
  flex-shrink: 0;
}

.mini-toast small {
  display: block;
  color: #8b8f99;
  font-size: 11.5px;
  margin-top: 2px;
}

.mini-chat {
  padding: 12px 14px;
  font-size: 13px;
}

.mc-b {
  padding: 8px 12px;
  border-radius: 14px;
  background: #26272d;
  width: fit-content;
  margin-bottom: 6px;
}

.mc-b.me {
  background: #f2f3f5;
  color: #111;
  margin-left: auto;
}

.mc-typing {
  display: flex;
  gap: 4px;
  padding: 10px 12px;
  background: #26272d;
  border-radius: 14px;
  width: fit-content;
}

.mc-typing i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #8b8f99;
  animation: typing-blink 1.2s infinite;
}

.mc-typing i:nth-child(2) {
  animation-delay: 0.2s;
}

.mc-typing i:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typing-blink {
  0%,
  80%,
  100% {
    opacity: 0.25;
  }
  40% {
    opacity: 1;
  }
}

.auth-foot {
  position: relative;
  z-index: 1;
  margin-top: 20px;
  color: #7c818c;
  font-size: 12px;
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
}

.auth-foot span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

/* ==================== 右侧表单面板 ==================== */
.auth-panel {
  display: grid;
  place-items: center;
  padding: 40px 28px;
  background: var(--surface-raised);
  min-width: 0;
}

.auth-form-wrap {
  width: min(400px, 100%);
}

.panel-enter {
  animation: panel-rise 0.45s var(--ease) both;
}

@keyframes panel-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.mobile-brand {
  display: none;
  font-size: 26px;
  margin-bottom: 22px;
}

/* ==================== 统一认证表单视觉规范 ==================== */
.auth-form-wrap :deep(.auth-header) {
  margin-bottom: 22px;
}

.auth-form-wrap :deep(.auth-heading) {
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.22;
  color: var(--text-primary);
}

.auth-form-wrap :deep(.auth-subtitle) {
  margin-top: 6px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.auth-form-wrap :deep(.auth-mode-seg) {
  width: 100%;
  margin: 0 0 22px;
}

.auth-form-wrap :deep(.auth-mode-seg button) {
  flex: 1;
}

.auth-form-wrap :deep(.el-form-item) {
  margin-bottom: 16px;
}

.auth-form-wrap :deep(.el-form-item__label) {
  width: 100%;
  padding-right: 0;
  margin-bottom: 6px;
  line-height: 1.4;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.auth-form-wrap :deep(.el-form-item.is-required:not(.is-no-asterisk) > .el-form-item__label::before) {
  display: none;
}

.auth-form-wrap :deep(.el-input__wrapper) {
  min-height: 46px;
  padding: 2px 14px;
  border-radius: var(--r-input);
  background-color: var(--surface-raised);
  box-shadow: 0 0 0 1px var(--border-strong) inset;
  transition:
    border-color var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease);
}

.auth-form-wrap :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px var(--text-tertiary) inset;
}

.auth-form-wrap :deep(.el-input__wrapper.is-focus) {
  box-shadow:
    0 0 0 1.5px var(--ink) inset,
    0 0 0 4px var(--border-subtle);
}

.auth-form-wrap :deep(.el-form-item.is-error .el-input__wrapper) {
  box-shadow: 0 0 0 1.5px var(--accent) inset;
}

.auth-form-wrap :deep(.el-input__inner) {
  font-size: 14px;
  color: var(--text-primary);
}

.auth-form-wrap :deep(.el-input__inner::placeholder) {
  color: var(--text-tertiary);
}

.auth-form-wrap :deep(.el-input__prefix-inner),
.auth-form-wrap :deep(.el-input__suffix-inner) {
  color: var(--text-tertiary);
}

.auth-form-wrap :deep(.el-form-item__error) {
  padding-top: 5px;
  font-size: 12px;
  color: var(--accent);
}

.auth-form-wrap :deep(.submit-item) {
  margin-top: 22px;
  margin-bottom: 0;
}

.auth-form-wrap :deep(.submit-btn) {
  width: 100%;
  height: 46px;
  border: 0;
  border-radius: var(--r-pill);
  background: var(--ink);
  color: var(--on-ink);
  font-size: 15px;
  font-weight: 600;
  transition:
    transform var(--dur-fast) var(--ease),
    opacity var(--dur-fast) var(--ease);
}

.auth-form-wrap :deep(.submit-btn:hover:not(:disabled)) {
  opacity: 0.88;
}

.auth-form-wrap :deep(.submit-btn:active:not(:disabled)) {
  transform: scale(0.98);
}

.auth-form-wrap :deep(.auth-footer) {
  margin-top: 22px;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
}

.auth-form-wrap :deep(.auth-link) {
  color: var(--text-primary);
  font-weight: 600;
  transition: color var(--dur-fast) var(--ease);
}

.auth-form-wrap :deep(.auth-link:hover) {
  color: var(--accent);
}

/* ==================== 响应式折叠 ==================== */
@media (max-width: 1100px) {
  .auth-visual {
    padding: 36px 36px;
  }

  .float.f2 {
    left: 200px;
  }

  .float.f3 {
    left: 220px;
  }
}

@media (max-width: 860px) {
  .auth-shell {
    grid-template-columns: 1fr;
  }

  .auth-visual {
    display: none;
  }

  .mobile-brand {
    display: block;
  }

  .auth-panel {
    padding: 32px 20px;
  }
}
</style>
