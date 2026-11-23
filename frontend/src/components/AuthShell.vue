<template>
  <main ref="shell" class="auth-shell">
    <!-- 左侧品牌与视觉展示区（桌面端显示） -->
    <section class="auth-showcase" aria-label="InterLinked 品牌展示">
      <div class="showcase-surface">
        <header class="showcase-top">
          <div class="brand-mark">
            <span class="brand-inter">Inter</span><span class="brand-linked">Linked</span>
          </div>
          <span class="brand-tag">Social Feed</span>
        </header>

        <div class="showcase-body">
          <div class="showcase-copy">
            <h2 class="showcase-headline">
              把值得记住的瞬间，<br />连成彼此的日常。
            </h2>
            <p class="showcase-desc">
              发现同频的人，记录图文动态，随时开启实时对话。
            </p>
          </div>

          <!-- 双层倒角交互画布：双圈交汇与可拖拽连接节点 -->
          <div class="stage-outer" aria-hidden="true">
            <div ref="stageRef" class="stage-inner" :class="{ 'stage-enter': animateEntrance }">
              <svg class="connection-svg" viewBox="0 0 520 280" fill="none" focusable="false">
                <!-- 微妙坐标参考线 -->
                <path class="grid-axis" d="M260 20V260M32 140H488" />
                <path class="reg-mark" d="M44 36H56M50 30V42M464 244H476M470 238V250" />

                <!-- 品牌双圈底色面与轨道 -->
                <circle class="plane plane-inter" cx="196" cy="146" r="96" />
                <circle class="plane plane-linked" cx="324" cy="134" r="92" />
                <circle class="orbit orbit-inter" cx="196" cy="146" r="96" />
                <circle class="orbit orbit-linked" cx="324" cy="134" r="92" />
                <circle class="orbit orbit-dashed" cx="196" cy="146" r="72" />
                <circle class="orbit orbit-dashed" cx="324" cy="134" r="66" />

                <!-- 双圈交汇高亮弧线 -->
                <path class="intersection-arc" d="M262 76A96 96 0 0 1 258 220" />
                <path class="echo-arc" d="M258 206A92 92 0 0 1 262 66" />

                <!-- 动态连接贝塞尔曲线 -->
                <g class="threads">
                  <path :d="curve(0, 1)" />
                  <path :d="curve(0, 2)" />
                  <path :d="curve(0, 3)" />
                  <path :d="curve(1, 4)" />
                  <path :d="curve(2, 5)" />
                </g>

                <!-- 可拖拽回弹节点 -->
                <g
                  v-for="(node, index) in nodes"
                  :key="index"
                  class="drag-node"
                  :class="{ dragging: active?.node === node }"
                  :transform="`translate(${node.x + node.dx} ${node.y + node.dy})`"
                  @pointerdown="startDrag($event, node)"
                  @pointermove="moveDrag"
                  @pointerup="endDrag"
                  @pointercancel="endDrag"
                  @lostpointercapture="endDrag"
                >
                  <title>拖动节点，松手回弹</title>
                  <circle class="drag-hit" :r="hitRadius" />
                  <g class="node-appearance">
                    <circle v-if="index === 0" class="node-halo" r="20" />
                    <circle class="drag-focus" r="15" />
                    <circle :class="node.style" :r="node.radius" />
                  </g>
                </g>
              </svg>

              <span class="stage-caption">拖动节点，感受实时连接</span>
            </div>
          </div>
        </div>

        <footer class="showcase-pillars">
          <div class="pillar">
            <span class="pillar-title">发现</span>
            <span class="pillar-note">热门图文瀑布流</span>
          </div>
          <div class="pillar">
            <span class="pillar-title">动态</span>
            <span class="pillar-note">关注好友实时更新</span>
          </div>
          <div class="pillar">
            <span class="pillar-title">私信</span>
            <span class="pillar-note">低延迟即时沟通</span>
          </div>
        </footer>
      </div>
    </section>

    <!-- 右侧专注认证工作区 -->
    <section class="auth-workspace">
      <div class="workspace-inner" :class="{ 'workspace-enter': animateEntrance }">
        <!-- 移动端顶部品牌标识 -->
        <div class="mobile-brand">
          <span class="brand-inter">Inter</span><span class="brand-linked">Linked</span>
        </div>

        <div class="auth-card">
          <slot />
        </div>
      </div>
    </section>
  </main>
</template>

<script>
// 登录、注册、找回密码之间切换时，不重复播放入场动画。
let hasEntered = false
</script>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, shallowRef } from 'vue'

const animateEntrance = !hasEntered
hasEntered = true
const shell = ref(null)
const stageRef = ref(null)
const active = shallowRef(null)
const stageWidth = ref(520)

const nodes = reactive(
  [
    { x: 260, y: 140, radius: 8, style: 'node inter' },
    { x: 138, y: 112, radius: 7, style: 'ring' },
    { x: 378, y: 102, radius: 7, style: 'node linked' },
    { x: 178, y: 214, radius: 6, style: 'ring' },
    { x: 96, y: 184, radius: 4.5, style: 'node muted' },
    { x: 416, y: 178, radius: 5.5, style: 'ring' },
  ].map((node) => ({ ...node, dx: 0, dy: 0 }))
)

const returns = new Map()
let observer
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const hitRadius = computed(() => Math.max(20, (24 * 520) / Math.max(stageWidth.value, 240)))

function curve(from, to) {
  const a = nodes[from]
  const b = nodes[to]
  const x1 = a.x + a.dx
  const y1 = a.y + a.dy
  const x2 = b.x + b.dx
  const y2 = b.y + b.dy
  const midX = (x1 + x2) / 2
  return `M${x1} ${y1}C${midX} ${y1} ${midX} ${y2} ${x2} ${y2}`
}

function startDrag(event, node) {
  if (active.value || !event.isPrimary || event.button !== 0) return
  const target = event.currentTarget
  const matrix = target.ownerSVGElement.getScreenCTM()
  if (!matrix) return
  event.preventDefault()
  cancelAnimationFrame(returns.get(node))
  returns.delete(node)
  const origin = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
  active.value = { node, target, pointerId: event.pointerId, origin, dx: node.dx, dy: node.dy }
  target.setPointerCapture(event.pointerId)
}

function moveDrag(event) {
  const drag = active.value
  if (!drag || event.pointerId !== drag.pointerId) return
  const matrix = drag.target.ownerSVGElement.getScreenCTM()
  if (!matrix) return
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
  let dx = drag.dx + point.x - drag.origin.x
  let dy = drag.dy + point.y - drag.origin.y
  const limit = 58 / Math.hypot(matrix.a, matrix.b)
  const distance = Math.hypot(dx, dy)
  if (distance > limit) {
    dx *= limit / distance
    dy *= limit / distance
  }
  const nx = drag.node.x + dx
  const ny = drag.node.y + dy
  if (nx < 24 || nx > 496 || ny < 24 || ny > 256) return
  drag.node.dx = dx
  drag.node.dy = dy
}

function endDrag(event) {
  const drag = active.value
  if (!drag || (event && event.pointerId !== drag.pointerId)) return
  active.value = null
  if (drag.target.hasPointerCapture(drag.pointerId)) drag.target.releasePointerCapture(drag.pointerId)
  const { node } = drag
  const dx = node.dx
  const dy = node.dy
  const start = performance.now()
  const frame = (now) => {
    const t = Math.min((now - start) / 720, 1)
    if (t === 1 || reducedMotion()) {
      node.dx = node.dy = 0
      returns.delete(node)
      return
    }
    const remaining = (1 - t) ** 3
    node.dx = dx * remaining
    node.dy = dy * remaining
    returns.set(node, requestAnimationFrame(frame))
  }
  frame(start)
}

onMounted(() => {
  shell.value
    ?.querySelectorAll('.orbit:not(.orbit-dashed), .threads path, .intersection-arc, .echo-arc')
    .forEach((el) => el.setAttribute('pathLength', '1'))

  if (stageRef.value) {
    observer = new ResizeObserver(() => {
      endDrag()
      const rect = stageRef.value?.getBoundingClientRect()
      if (rect && rect.width > 0) stageWidth.value = rect.width
    })
    observer.observe(stageRef.value)
  }
})

onUnmounted(() => {
  observer?.disconnect()
  active.value = null
  for (const id of returns.values()) cancelAnimationFrame(id)
  returns.clear()
})
</script>

<style scoped>
/* ==================== 非对称分栏骨架 ==================== */
.auth-shell {
  --auth-canvas: var(--surface-base);
  --auth-panel: var(--surface-raised);
  --auth-line: rgba(17, 17, 26, 0.14);
  --auth-axis: rgba(17, 17, 26, 0.055);
  --auth-muted-node: #8b8f9c;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(440px, 0.85fr);
  background: var(--auth-canvas);
  color: var(--text-primary);
}

/* ==================== 左侧品牌展示区 ==================== */
.auth-showcase {
  padding: 20px 0 20px 20px;
  display: flex;
  min-width: 0;
}

.showcase-surface {
  position: relative;
  flex: 1;
  min-width: 0;
  border-radius: var(--r-xl);
  background:
    radial-gradient(64% 52% at 14% 12%, rgba(244, 63, 94, 0.065), transparent 72%),
    radial-gradient(58% 50% at 88% 82%, rgba(37, 99, 235, 0.07), transparent 74%),
    var(--surface-sunken);
  border: 1px solid var(--border-subtle);
  padding: 36px 44px 32px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 28px;
  overflow: hidden;
}

.showcase-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.brand-mark {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
  user-select: none;
}

.brand-inter {
  color: var(--brand-inter);
}

.brand-linked {
  color: var(--brand-linked);
}

.brand-tag {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-secondary);
  padding: 6px 12px;
  border-radius: var(--r-pill);
  background: var(--surface-raised);
  border: 1px solid var(--border-subtle);
}

.showcase-body {
  display: flex;
  flex-direction: column;
  gap: 28px;
  margin: auto 0;
}

.showcase-copy {
  max-width: 480px;
}

.showcase-headline {
  font-size: clamp(28px, 3vw, 40px);
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.03em;
  color: var(--text-primary);
  margin-bottom: 14px;
}

.showcase-desc {
  font-size: 15px;
  line-height: 1.65;
  color: var(--text-secondary);
}

/* Double-Bezel 交互画布外框与内芯 */
.stage-outer {
  padding: 6px;
  border-radius: 26px;
  background: rgba(17, 17, 26, 0.035);
  border: 1px solid var(--border-subtle);
}

.stage-inner {
  position: relative;
  border-radius: 20px;
  background: var(--surface-raised);
  border: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-1);
  padding: 12px 14px 10px;
  overflow: hidden;
}

.connection-svg {
  display: block;
  width: 100%;
  height: auto;
}

.grid-axis {
  stroke: var(--auth-axis);
  stroke-width: 1;
}

.reg-mark {
  stroke: var(--auth-line);
  stroke-width: 1.1;
}

.plane {
  opacity: 0.085;
}

.plane-inter {
  fill: var(--brand-inter);
}

.plane-linked {
  fill: var(--brand-linked);
}

.orbit {
  stroke-width: 1.25;
}

.orbit-inter {
  stroke: rgba(244, 63, 94, 0.34);
}

.orbit-linked {
  stroke: rgba(37, 99, 235, 0.34);
}

.orbit-dashed {
  stroke: var(--auth-line);
  stroke-dasharray: 2 6;
  opacity: 0.7;
}

.intersection-arc {
  stroke: var(--brand-inter);
  stroke-width: 3.5;
  stroke-linecap: round;
  opacity: 0.72;
}

.echo-arc {
  stroke: var(--brand-linked);
  stroke-width: 3;
  stroke-linecap: round;
  opacity: 0.45;
}

.threads path {
  stroke: var(--auth-line);
  stroke-width: 1.35;
}

.drag-node {
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.drag-node.dragging {
  cursor: grabbing;
}

.drag-hit {
  fill: transparent;
}

.drag-focus {
  fill: none;
  stroke: var(--ink);
  stroke-width: 1.2;
  opacity: 0;
  transition: opacity var(--dur-fast) var(--ease);
}

.drag-node:hover .drag-focus,
.drag-node.dragging .drag-focus {
  opacity: 0.32;
}

.node-halo {
  fill: var(--brand-inter);
  opacity: 0.14;
}

.ring {
  fill: var(--surface-raised);
  stroke: var(--ink);
  stroke-width: 1.6;
}

.node.inter {
  fill: var(--brand-inter);
}

.node.linked {
  fill: var(--brand-linked);
}

.node.muted {
  fill: var(--auth-muted-node);
}

.stage-caption {
  position: absolute;
  right: 16px;
  bottom: 12px;
  font-size: 11px;
  font-weight: 500;
  color: var(--text-tertiary);
  pointer-events: none;
  user-select: none;
}

/* 左侧底部三项能力锚点 */
.showcase-pillars {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  padding-top: 22px;
  border-top: 1px solid var(--border-subtle);
}

.pillar {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pillar-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
}

.pillar-note {
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.45;
}

/* 描线入场动画 */
.stage-enter :is(.orbit:not(.orbit-dashed), .threads path, .intersection-arc, .echo-arc) {
  stroke-dasharray: 1;
  animation: draw-line 1.1s var(--ease) both;
}

.stage-enter :is(.node-appearance, .reg-mark, .orbit-dashed) {
  animation: fade-in 0.45s var(--ease) 0.55s both;
}

.stage-enter .plane {
  animation: reveal-plane 0.55s var(--ease) 0.65s both;
}

/* ==================== 右侧认证工作区 ==================== */
.auth-workspace {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 44px;
  min-width: 0;
}

.workspace-inner {
  width: 100%;
  max-width: 400px;
}

.workspace-enter {
  animation: auth-rise 0.55s var(--ease) both;
}

.mobile-brand {
  display: none;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.03em;
  text-align: center;
  margin-bottom: 20px;
}

.auth-card {
  width: 100%;
  padding: 40px 36px 34px;
  background: var(--auth-panel);
  border: 1px solid var(--border-subtle);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-2);
}

/* ==================== 统一认证表单视觉规范 ==================== */
.auth-card :deep(.auth-header) {
  margin-bottom: 28px;
}

.auth-card :deep(.auth-heading) {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.25;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.auth-card :deep(.auth-subtitle) {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.auth-card :deep(.el-form-item) {
  margin-bottom: 20px;
}

.auth-card :deep(.el-form-item__label) {
  width: 100%;
  padding-right: 0;
  margin-bottom: 7px;
  line-height: 1.4;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

/* 隐藏必填星号占位，让顶部标签更利落 */
.auth-card :deep(.el-form-item.is-required:not(.is-no-asterisk) > .el-form-item__label::before) {
  display: none;
}

.auth-card :deep(.el-input__wrapper) {
  min-height: 46px;
  padding: 2px 14px;
  border-radius: 12px;
  background-color: var(--surface-sunken);
  box-shadow: 0 0 0 1px transparent inset;
  transition:
    background-color var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease);
}

.auth-card :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px var(--border-strong) inset;
}

.auth-card :deep(.el-input__wrapper.is-focus) {
  background-color: var(--surface-raised);
  box-shadow:
    0 0 0 1.5px var(--ink) inset,
    0 0 0 4px rgba(17, 17, 26, 0.06);
}

.auth-card :deep(.el-form-item.is-error .el-input__wrapper) {
  background-color: var(--surface-raised);
  box-shadow: 0 0 0 1.5px var(--el-color-danger) inset;
}

.auth-card :deep(.el-input__inner) {
  font-size: 14px;
  color: var(--text-primary);
}

.auth-card :deep(.el-input__inner::placeholder) {
  color: var(--text-tertiary);
}

.auth-card :deep(.el-input__prefix-inner),
.auth-card :deep(.el-input__suffix-inner) {
  color: var(--text-tertiary);
}

.auth-card :deep(.el-form-item__error) {
  padding-top: 5px;
  font-size: 12px;
}

.auth-card :deep(.submit-item) {
  margin-top: 26px;
  margin-bottom: 0;
}

.auth-card :deep(.submit-btn) {
  width: 100%;
  height: 46px;
  border: 0;
  border-radius: var(--r-pill);
  background: var(--ink);
  color: var(--on-ink);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.04em;
  box-shadow: var(--shadow-1);
  transition:
    transform var(--dur-fast) var(--ease),
    opacity var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease);
}

.auth-card :deep(.submit-btn:hover:not(:disabled)) {
  opacity: 0.9;
  box-shadow: var(--shadow-2);
}

.auth-card :deep(.submit-btn:active:not(:disabled)) {
  transform: scale(0.985);
}

.auth-card :deep(.auth-footer) {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border-subtle);
  text-align: center;
  color: var(--text-secondary);
  font-size: 14px;
}

.auth-card :deep(.auth-link) {
  color: var(--text-primary);
  font-weight: 600;
  transition: color var(--dur-fast) var(--ease);
}

.auth-card :deep(.auth-link:hover) {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* ==================== 深色模式适配 ==================== */
:global(body.dark) .auth-shell {
  --auth-line: rgba(255, 255, 255, 0.16);
  --auth-axis: rgba(255, 255, 255, 0.06);
  --auth-muted-node: #737b8c;
}

:global(body.dark) .showcase-surface {
  background:
    radial-gradient(64% 52% at 14% 12%, rgba(244, 63, 94, 0.12), transparent 72%),
    radial-gradient(58% 50% at 88% 82%, rgba(37, 99, 235, 0.13), transparent 74%),
    #131820;
}

:global(body.dark) .stage-outer {
  background: rgba(255, 255, 255, 0.03);
}

:global(body.dark) .auth-card :deep(.el-input__wrapper.is-focus) {
  box-shadow:
    0 0 0 1.5px var(--ink) inset,
    0 0 0 4px rgba(255, 255, 255, 0.08);
}

/* ==================== 动效关键帧 ==================== */
@keyframes draw-line {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
}

@keyframes reveal-plane {
  from {
    opacity: 0;
  }
  to {
    opacity: 0.085;
  }
}

@keyframes auth-rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* ==================== 响应式折叠 ==================== */
@media (max-width: 960px) {
  .auth-shell {
    grid-template-columns: 1fr;
  }

  .auth-showcase {
    display: none;
  }

  .auth-workspace {
    padding: 32px 20px;
  }

  .mobile-brand {
    display: block;
  }
}

@media (max-width: 520px) {
  .auth-workspace {
    padding: 24px 16px;
  }

  .auth-card {
    padding: 30px 22px 26px;
    border-radius: var(--r-lg);
  }

  .auth-card :deep(.auth-heading) {
    font-size: 23px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .workspace-enter,
  .stage-enter :is(.orbit, .threads path, .intersection-arc, .echo-arc, .node-appearance, .reg-mark, .plane) {
    animation: none;
    stroke-dashoffset: 0;
  }
}
</style>
