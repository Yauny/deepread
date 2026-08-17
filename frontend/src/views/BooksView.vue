<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createStore, StoreError } from '@/store/store'
import type { Book } from '@/store/types'

const router = useRouter()
const store = createStore()

const tabs = [
  { key: 'deep_reading', label: '深读中' },
  { key: 'pending', label: '待开始' },
  { key: 'mastered', label: '已读透' },
  { key: 'abandoned', label: '已放弃' },
] as const
const activeTab = ref<(typeof tabs)[number]['key']>('deep_reading')
const books = ref<Book[]>([])
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    books.value = await store.listBooks(activeTab.value)
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}

onMounted(load)

function openBook(id: string) {
  router.push(`/books/${id}`)
}

async function abandonBook(book: Book) {
  try {
    const { value } = await ElMessageBox.prompt(
      `确定放弃吗？你已读到第${book.currentLayer}层。（输入原因可选）`,
      '放弃这本书',
      { confirmButtonText: '放弃', cancelButtonText: '取消', inputPlaceholder: '放弃原因（选填）' },
    )
    await store.softDeleteBook(book.id, value ?? '')
    ElMessage.success('已移入"已放弃"')
    await load()
  } catch {
    /* 取消 */
  }
}

async function restoreBook(book: Book) {
  try {
    await store.restoreBook(book.id)
    ElMessage.success(`《${book.title}》已恢复，进度原样保留`)
    await load()
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  }
}

async function hardDelete(book: Book) {
  try {
    await ElMessageBox.confirm(
      `彻底删除《${book.title}》？连同层记录、闪回、卡住点一并清除，不可恢复。`,
      '彻底删除',
      { type: 'warning', confirmButtonText: '彻底删除', cancelButtonText: '取消' },
    )
    await store.hardDeleteBook(book.id)
    ElMessage.success('已彻底删除')
    await load()
  } catch {
    /* 取消 */
  }
}

function statusBadge(book: Book): string {
  if (book.status === 'mastered') return 'badge ok'
  if (book.overdueDays && book.overdueDays > 0) return 'badge warn'
  return 'badge'
}

function statusText(book: Book): string {
  if (book.status === 'mastered') return '已读透'
  if (book.overdueDays && book.overdueDays > 0) return `已逾期${book.overdueDays}天`
  return book.status === 'deep_reading' ? `第${book.currentLayer}层` : ''
}
</script>

<template>
  <div>
    <div class="page-head">
      <h1>书库</h1>
      <el-button type="primary" @click="router.push('/books/add')">＋ 添加书籍</el-button>
    </div>

    <el-tabs v-model="activeTab" @tab-change="load">
      <el-tab-pane v-for="tab in tabs" :key="tab.key" :name="tab.key" :label="tab.label">
        <div v-loading="loading" class="book-grid">
          <el-empty
            v-if="books.length === 0"
            :description="`暂无${tab.label}的书`"
            :image-size="80"
          />
          <div v-for="book in books" :key="book.id" class="card book-card">
            <div class="book-main" @click="openBook(book.id)">
              <div class="book-title">
                《{{ book.title }}》
                <span :class="statusBadge(book)" style="margin-left: 6px">{{ statusText(book) }}</span>
              </div>
              <p class="muted" v-if="book.author">{{ book.author }}</p>
              <p class="muted" v-if="book.status === 'abandoned' && book.abandonedReason">
                放弃原因：{{ book.abandonedReason }}
              </p>
            </div>
            <div class="book-actions">
              <el-button v-if="book.status !== 'abandoned'" size="small" @click.stop="abandonBook(book)">放弃</el-button>
              <template v-if="book.status === 'abandoned'">
                <el-button size="small" type="primary" plain @click.stop="restoreBook(book)">恢复</el-button>
                <el-button size="small" type="danger" plain @click.stop="hardDelete(book)">彻底删除</el-button>
              </template>
            </div>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped>
.book-grid { min-height: 120px; }
.book-card { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.book-main { flex: 1; cursor: pointer; }
.book-title { font-size: 17px; font-weight: 600; }
.book-actions { display: flex; gap: 8px; flex-shrink: 0; }
</style>
