<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { createStore, StoreError } from '@/store/store'
import type { Dashboard } from '@/store/types'

const router = useRouter()
const store = createStore()

const data = ref<Dashboard | null>(null)
const loading = ref(true)

onMounted(async () => {
  try {
    data.value = await store.dashboard()
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

function layerLabel(layer: number): string {
  return layer <= 4 ? `第${layer}层` : '教出层'
}

function focusAction() {
  const f = data.value?.focus
  if (!f?.book) return
  router.push(`/books/${f.book.id}`)
}
</script>

<template>
  <div v-loading="loading">
    <div class="page-head">
      <h1>今日聚焦</h1>
    </div>

    <!-- 主卡 -->
    <div v-if="data?.focus.book" class="card focus-card" @click="focusAction">
      <h2>{{ data.focus.type === 'recall_due' ? '⏰ 闪回到期' : '📖 今日聚焦' }}</h2>
      <p class="focus-title">《{{ data.focus.book.title }}》</p>
      <p class="muted">
        <template v-if="data.focus.type === 'recall_due'">
          第{{ data.focus.recall?.round }}次闪回已到期，趁记忆还在，写个例子吧
        </template>
        <template v-else-if="data.focus.type === 'continue_reading'">
          {{ layerLabel(data.focus.book.currentLayer) }} 进行中
        </template>
        <template v-else>一本新书，动笔即开始</template>
      </p>
      <el-button
        type="primary"
        :style="{ marginTop: '12px' }"
        @click.stop="focusAction"
      >
        {{ data.focus.action === 'review' ? '立即复习'
          : data.focus.action === 'continue' ? '继续阅读'
          : data.focus.action === 'start' ? '开始阅读' : '' }}
      </el-button>
    </div>
    <el-empty v-else-if="!loading" description="书库空空如也，去添加第一本书吧">
      <el-button type="primary" @click="router.push('/books/add')">添加书籍</el-button>
    </el-empty>

    <!-- 辅卡：闪回提醒 -->
    <div v-if="data && data.dueRecalls.length > 0" class="card">
      <h2>⏰ 闪回提醒</h2>
      <div
        v-for="r in data.dueRecalls"
        :key="r.bookId"
        class="sub-item"
      >
        <div>
          <p>《{{ r.bookTitle }}》第{{ r.round }}次闪回已到期</p>
          <p class="muted">趁记忆还在，写个例子吧</p>
        </div>
        <el-button size="small" type="primary" plain @click="router.push(`/books/${r.bookId}`)">
          立即复习
        </el-button>
      </div>
    </div>

    <!-- 辅卡：卡住警告 -->
    <div v-if="data && data.openStuckCount > 0" class="card">
      <h2>⚠️ 卡住警告</h2>
      <div class="sub-item">
        <p>有{{ data.openStuckCount }}个问题待解决</p>
        <el-button size="small" @click="router.push('/books')">去看看</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.focus-card { cursor: pointer; }
.focus-title { font-size: 20px; font-weight: 600; margin: 8px 0 4px; }
.sub-item {
  display: flex; justify-content: space-between; align-items: center;
  padding: 8px 0; border-bottom: 1px solid var(--line);
}
.sub-item:last-child { border-bottom: none; }
.sub-item p { margin: 0; }
</style>
