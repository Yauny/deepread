<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

/** 导航项（PC 侧边栏 / 移动底部导航共用） */
const navItems = [
  { path: '/', label: '首页', icon: '🏠' },
  { path: '/books', label: '书库', icon: '📚' },
  { path: '/settings', label: '设置', icon: '⚙️' },
]

const activePath = computed(() => {
  if (route.path.startsWith('/books')) return '/books'
  return route.path
})

function go(path: string) {
  router.push(path)
}
</script>

<template>
  <div class="layout">
    <!-- PC 侧边栏（≥768px 显示） -->
    <aside class="layout-side">
      <div class="side-brand">
        <span class="side-logo">📖</span>
        <div>
          <div class="side-title">深读</div>
          <div class="side-tag">思考健身房</div>
        </div>
      </div>
      <nav class="side-nav">
        <a
          v-for="item in navItems"
          :key="item.path"
          :class="{ active: activePath === item.path }"
          @click="go(item.path)"
        >
          <span class="nav-icon">{{ item.icon }}</span>{{ item.label }}
        </a>
      </nav>
      <div class="side-foot muted">本地数据 · 无需登录</div>
    </aside>

    <!-- 主内容 -->
    <main class="layout-main">
      <slot />
    </main>

    <!-- 移动底部导航（<768px 显示） -->
    <nav class="mobile-nav">
      <a
        v-for="item in navItems"
        :key="item.path"
        :class="{ active: activePath === item.path }"
        @click="go(item.path)"
      >
        <span class="nav-icon">{{ item.icon }}</span>
        <span>{{ item.label }}</span>
      </a>
    </nav>
  </div>
</template>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
}

/* ---------- PC 侧边栏 ---------- */
.layout-side {
  width: 220px;
  flex-shrink: 0;
  background: var(--card);
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  padding: 20px 12px;
  position: sticky;
  top: 0;
  height: 100vh;
}
.side-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px 20px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 16px;
}
.side-logo { font-size: 28px; }
.side-title { font-size: 20px; font-weight: 700; letter-spacing: 2px; }
.side-tag { font-size: 12px; color: var(--ink-faint); }
.side-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}
.side-nav a {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  color: var(--ink-soft);
  font-size: 15px;
  cursor: pointer;
  user-select: none;
}
.side-nav a:hover { background: var(--paper); color: var(--ink); }
.side-nav a.active {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}
.nav-icon { font-size: 16px; }
.side-foot { padding: 0 8px; }

/* ---------- 主内容 ---------- */
.layout-main {
  flex: 1;
  min-width: 0;
  padding: 24px;
  max-width: 1100px;
}

/* ---------- 移动底部导航 ---------- */
.mobile-nav {
  display: none;
  position: fixed;
  left: 0; right: 0; bottom: 0;
  background: var(--card);
  border-top: 1px solid var(--line);
  padding-bottom: env(safe-area-inset-bottom);
  z-index: 100;
}
.mobile-nav a {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 0;
  font-size: 12px;
  color: var(--ink-soft);
}
.mobile-nav a.active { color: var(--accent); font-weight: 600; }

/* ---------- 响应式断点 ---------- */
@media (max-width: 767px) {
  .layout-side { display: none; }
  .layout-main {
    padding: 16px;
    padding-bottom: calc(64px + env(safe-area-inset-bottom));
  }
  .mobile-nav { display: flex; }
}
</style>
