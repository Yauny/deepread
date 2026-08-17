<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createStore, StoreError } from '@/store/store'
import type { BookDetail, RecallNextDue, StuckPoint } from '@/store/types'

const route = useRoute()
const router = useRouter()
const store = createStore()

const bookId = route.params.id as string
const detail = ref<BookDetail | null>(null)
const loading = ref(true)
const currentTab = ref('1')

// 进入详情即转 deep_reading
onMounted(async () => {
  try {
    const result = await store.enterBookDetail(bookId)
    if (result.warning === 'LIMIT') {
      ElMessage.warning('请先完成一本再进行下一本')
    }
    await load()
  } catch (e) {
    if (e instanceof StoreError) {
      ElMessage.error(e.message)
      router.push('/books')
    }
  } finally {
    loading.value = false
  }
})

async function load() {
  detail.value = await store.getBookDetail(bookId)
  // 同步当前 Tab 到可编辑层
  const cur = detail.value.book.currentLayer
  currentTab.value = String(cur)
}

const isMastered = computed(() => detail.value?.book.isMastered ?? false)

// ---------- 层相关 ----------
const layerInputs = ref<Record<number, string>>({})

function layerStatusText(layer: import('@/store/types').Layer): string {
  switch (layer.status) {
    case 'not_started': return '未开始'
    case 'draft': return '进行中'
    case 'completed': return '已完成'
  }
}

const layerTitles: Record<number, { name: string; hint: string; max?: number }> = {
  1: { name: '新鲜层', hint: '写一句话预判："我觉得这本书核心在讲______"', max: 200 },
  2: { name: '结构层', hint: '写三段式骨架："作者的核心论点是 A，他用 B 和 C 来证明"', max: 800 },
  3: { name: '批判层', hint: '写"我不同意______，因为______"', max: 800 },
  4: { name: '应用层', hint: '写"我在生活中实践了______，结果是______"', max: 800 },
  5: { name: '教出层', hint: '想象一个没读过这本书的朋友，用你自己的话把这本书讲给他听（不限字数）' },
}

const currentLayerObj = computed(() =>
  detail.value?.layers.find((l) => l.layer === Number(currentTab.value)),
)

async function saveDraft() {
  const layer = Number(currentTab.value)
  const content = layerInputs.value[layer] ?? ''
  if (!content.trim()) {
    ElMessage.warning('内容为空，先写点什么吧')
    return
  }
  try {
    await store.saveLayerDraft(bookId, layer, content)
    ElMessage.success('进度已保存')
    await load()
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  }
}

async function completeLayer() {
  const layer = Number(currentTab.value)
  const content = layerInputs.value[layer] ?? ''
  if (!content.trim()) {
    ElMessage.warning('内容为空，无法提交')
    return
  }
  try {
    await store.completeLayer(bookId, layer)
    ElMessage.success(
      layer === 1 ? '🎉 恭喜完成第1层！3天后将触发第一次闪回'
      : layer === 5 ? '🎉 四层读透 + 讲稿完成！你已能把它讲给别人了'
      : `🎉 恭喜完成第${layer}层！`,
    )
    await load()
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  }
}

function onLayerClick(layer: import('@/store/types').Layer) {
  if (!layer.unlockable && layer.status !== 'completed') {
    ElMessage.info(`先完成第${layer.layer - 1}层，再来看这里`)
    return
  }
  currentTab.value = String(layer.layer)
  if (layer.status === 'not_started' || layer.status === 'draft') {
    layerInputs.value[layer.layer] = layer.content ?? ''
  }
}

// ---------- 闪回 ----------
const recallInput = ref('')

const nextDue = computed<RecallNextDue | null>(() => detail.value?.recalls.nextDue ?? null)

async function submitRecall() {
  const example = recallInput.value.trim()
  if (!example) {
    ElMessage.warning('请填写闪回内容')
    return
  }
  try {
    await store.submitRecall(bookId, example)
    ElMessage.success('🎉 闪回已提交')
    recallInput.value = ''
    await load()
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  }
}

function recallTaskText(round: number): string {
  return round === 1 ? '这本书讲了什么？用一句话复述它的核心'
    : round === 2 ? '结合最近生活，举一个和这本书相关的真实例子'
    : '准备讲课：你会讲哪三个要点？'
}

// ---------- 卡住点 ----------
const stuckForm = ref({ location: '', question: '' })
const stuckAnswers = ref<Record<string, string>>({})

async function addStuckPoint() {
  if (!stuckForm.value.question.trim()) {
    ElMessage.warning('请填写问题')
    return
  }
  try {
    await store.addStuckPoint({
      bookId,
      layer: Number(currentTab.value),
      location: stuckForm.value.location,
      question: stuckForm.value.question,
    })
    ElMessage.success('问题已记录')
    stuckForm.value = { location: '', question: '' }
    await load()
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  }
}

/** 教出层"这句我讲不明白"：一键生成教出层卡住点 */
async function teachBlocked() {
  try {
    await store.addStuckPoint({
      bookId,
      layer: 5,
      question: '（教出层）这句我讲不明白：' + (stuckBlockedText.value || '……'),
    })
    ElMessage.success('已记录为卡住点，之后回来补')
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  }
}
const stuckBlockedText = ref('')

async function resolveStuckPoint(point: StuckPoint) {
  try {
    await ElMessageBox.prompt('答案是什么？（选填）', '解决卡住点', {
      confirmButtonText: '已解决',
      cancelButtonText: '取消',
    })
  } catch {
    return // 取消
  }
  const answer = stuckAnswers.value[point.id] ?? ''
  try {
    await store.resolveStuckPoint(point.id, answer)
    ElMessage.success('已解决')
    await load()
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  }
}

// ---------- 放弃 / 删除 ----------
async function abandonBook() {
  try {
    const { value } = await ElMessageBox.prompt(
      `确定放弃吗？你已读到第${detail.value?.book.currentLayer ?? 1}层。（输入原因可选）`,
      '放弃这本书',
      { confirmButtonText: '放弃', cancelButtonText: '取消', inputPlaceholder: '放弃原因（选填）' },
    )
    await store.softDeleteBook(bookId, value ?? '')
    ElMessage.success('已移入"已放弃"')
    router.push('/books')
  } catch {
    /* 取消 */
  }
}

async function hardDelete() {
  try {
    await ElMessageBox.confirm(
      '彻底删除将连同层记录、闪回、卡住点一并清除，且不可恢复。确定吗？',
      '彻底删除',
      { type: 'warning', confirmButtonText: '彻底删除', cancelButtonText: '取消' },
    )
    await store.hardDeleteBook(bookId)
    ElMessage.success('已彻底删除')
    router.push('/books')
  } catch {
    /* 取消 */
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
}
</script>

<template>
  <div v-loading="loading">
    <!-- 毕业证书（读透后） -->
    <div v-if="detail && isMastered" class="card cert">
      <div class="cert-title">🎓 毕业证书</div>
      <h1 class="cert-book">《{{ detail.book.title }}》</h1>
      <p class="muted" v-if="detail.book.author">{{ detail.book.author }}</p>
      <p class="muted">
        阅读跨度：{{ formatDate(detail.book.createdAt) }} → {{ formatDate(detail.book.updatedAt) }}
      </p>

      <div v-for="l in detail.layers.filter(x => x.layer <= 4)" :key="l.layer" class="cert-section">
        <h3>{{ layerTitles[l.layer].name }}</h3>
        <p class="cert-content">{{ l.content }}</p>
      </div>

      <div class="cert-section">
        <h3>我的三次闪回</h3>
        <p v-for="r in detail.recalls.completed" :key="r.id" class="cert-content">
          [第{{ r.round }}次] {{ r.example }}
        </p>
      </div>

      <div class="cert-section">
        <h3>教出层讲稿</h3>
        <p class="cert-content">{{ detail.layers.find(x => x.layer === 5)?.content }}</p>
      </div>

      <div class="cert-sign">这本书，变成了我的。</div>

      <div style="display: flex; gap: 10px; margin-top: 16px">
        <el-button @click="router.push('/books')">返回书库</el-button>
        <el-button type="danger" plain @click="hardDelete">彻底删除</el-button>
      </div>
    </div>

    <!-- 正常详情 -->
    <template v-else-if="detail">
      <div class="page-head">
        <div>
          <h1>《{{ detail.book.title }}》</h1>
          <p class="muted" v-if="detail.book.author">{{ detail.book.author }}</p>
        </div>
        <div style="display: flex; gap: 10px">
          <el-button @click="router.push('/books')">返回书库</el-button>
          <el-button @click="abandonBook">放弃</el-button>
          <el-button type="danger" plain @click="hardDelete">彻底删除</el-button>
        </div>
      </div>

      <!-- 卡住横幅 -->
      <el-alert
        v-if="detail.openStuckCount > 0"
        :title="`有${detail.openStuckCount}个问题待解决`"
        type="warning" show-icon :closable="false"
        style="margin-bottom: 14px"
      />

      <!-- 闪回提醒 -->
      <el-alert
        v-if="nextDue && nextDue.status === 'due'"
        :title="`《${detail.book.title}》第${nextDue.round}次闪回到期，趁记忆还在，写个例子吧`"
        type="info" show-icon :closable="false" style="margin-bottom: 14px"
      />

      <!-- 五层 Tabs -->
      <el-tabs v-model="currentTab" @tab-click="(t: any) => onLayerClick(detail!.layers[Number(t.paneName) - 1])">
        <el-tab-pane
          v-for="l in detail.layers"
          :key="l.layer"
          :name="String(l.layer)"
          :label="`L${l.layer} ${layerStatusText(l)}`"
          :disabled="!l.unlockable && l.status !== 'completed'"
        >
          <template #label>
            <span :class="l.status === 'completed' ? 'layer-done' : ''">
              L{{ l.layer }} {{ layerStatusText(l) }}
            </span>
          </template>
        </el-tab-pane>
      </el-tabs>

      <!-- 当前层编辑区 -->
      <div v-if="currentLayerObj" class="card">
        <h2>{{ layerTitles[currentLayerObj.layer].name }}</h2>
        <p class="muted" style="margin-bottom: 10px">{{ layerTitles[currentLayerObj.layer].hint }}</p>

        <!-- 只读（已完成） -->
        <div v-if="currentLayerObj.status === 'completed'" class="layer-readonly">
          <p>{{ currentLayerObj.content }}</p>
          <p class="muted" style="margin-top: 8px">✅ 已完成于 {{ formatDate(currentLayerObj.completedAt) }}（提交即定格）</p>
        </div>

        <!-- 可编辑 -->
        <template v-else>
          <el-input
            v-model="layerInputs[currentLayerObj.layer]"
            type="textarea"
            :rows="currentLayerObj.layer === 5 ? 12 : 6"
            :maxlength="layerTitles[currentLayerObj.layer].max"
            :show-word-limit="!!layerTitles[currentLayerObj.layer].max"
            :placeholder="layerTitles[currentLayerObj.layer].hint"
          />
          <div style="display: flex; gap: 10px; margin-top: 12px">
            <el-button @click="saveDraft">保存进度</el-button>
            <el-button type="primary" @click="completeLayer">提交并完成此层</el-button>
            <!-- 教出层专属 -->
            <template v-if="currentLayerObj.layer === 5">
              <el-input
                v-model="stuckBlockedText"
                placeholder="这句我讲不明白……"
                style="width: 220px"
                size="small"
              />
              <el-button size="small" @click="teachBlocked">这句我讲不明白</el-button>
            </template>
          </div>
        </template>
      </div>

      <!-- 闪回区 -->
      <div class="card">
        <h2>闪回 <span class="muted">（{{ detail.recalls.completed.length }}/3）</span></h2>

        <div v-if="nextDue" class="recall-due">
          <p class="muted">
            {{ recallTaskText(nextDue.round) }}
            <span v-if="nextDue.status === 'pending'">
              （{{ formatDate(nextDue.dueDate) }} 到期）
            </span>
            <span v-else-if="nextDue.status === 'due'" class="recall-due-now">已到期，快写！</span>
            <span v-else class="recall-overdue">已逾期 {{ nextDue.overdueDays }} 天</span>
          </p>
          <div style="display: flex; gap: 8px; margin-top: 8px" v-if="nextDue.status !== 'pending'">
            <el-input v-model="recallInput" placeholder="写下你的闪回" />
            <el-button type="primary" @click="submitRecall">提交闪回</el-button>
          </div>
        </div>
        <el-empty v-else description="三次闪回已完成 🎉" :image-size="60" />

        <div v-if="detail.recalls.completed.length > 0" class="recall-list">
          <div v-for="r in [...detail.recalls.completed].reverse()" :key="r.id" class="recall-item">
            <span class="badge">第{{ r.round }}次</span>
            <p>{{ r.example }}</p>
            <p class="muted">{{ formatDate(r.createdAt) }}</p>
          </div>
        </div>
      </div>

      <!-- 卡住点区 -->
      <div class="card">
        <h2>卡住点</h2>

        <div class="stuck-form" style="display: flex; gap: 8px; margin-bottom: 12px">
          <el-input v-model="stuckForm.location" placeholder="第X章/页（选填）" style="width: 160px" />
          <el-input v-model="stuckForm.question" placeholder="我卡在……，问题是______" />
          <el-button type="primary" @click="addStuckPoint">记录问题</el-button>
        </div>

        <div v-if="detail.stuckPoints.length === 0" class="muted">暂无卡住点，遇到读不懂的地方就记下来</div>
        <div v-else class="stuck-list">
          <div v-for="p in detail.stuckPoints" :key="p.id" class="stuck-item" :class="{ resolved: p.status === 'resolved' }">
            <div style="display: flex; justify-content: space-between; gap: 8px">
              <div>
                <span class="badge warn">L{{ p.layer }}</span>
                <span v-if="p.location" class="muted" style="margin-left: 6px">{{ p.location }}</span>
                <p style="margin-top: 4px">{{ p.question }}</p>
                <p v-if="p.status === 'resolved'" class="muted" style="margin-top: 4px">
                  ✅ 答案：{{ p.answer || '（未填写）' }}
                </p>
              </div>
              <el-button v-if="p.status === 'open'" size="small" @click="resolveStuckPoint(p)">已解决</el-button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <el-empty v-else-if="!loading" description="书籍不存在" />
  </div>
</template>

<style scoped>
.cert { text-align: center; padding: 32px; }
.cert-title { font-size: 14px; letter-spacing: 4px; color: var(--accent); }
.cert-book { font-size: 28px; margin: 12px 0 4px; }
.cert-section { text-align: left; margin-top: 20px; border-top: 1px solid var(--line); padding-top: 14px; }
.cert-section h3 { font-size: 15px; color: var(--accent); margin-bottom: 6px; }
.cert-content { white-space: pre-wrap; line-height: 1.8; }
.cert-sign { margin-top: 28px; font-size: 16px; color: var(--accent); letter-spacing: 2px; }

.layer-readonly { white-space: pre-wrap; line-height: 1.8; background: var(--paper); padding: 14px; border-radius: 8px; }

.recall-due { background: var(--warn-soft); padding: 12px; border-radius: 8px; margin-bottom: 12px; }
.recall-due-now { color: var(--accent); font-weight: 600; }
.recall-overdue { color: var(--danger); font-weight: 600; }
.recall-list { display: flex; flex-direction: column; gap: 10px; }
.recall-item { border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; }
.recall-item p { margin: 4px 0; white-space: pre-wrap; }

.stuck-list { display: flex; flex-direction: column; gap: 8px; }
.stuck-item { background: var(--stuck); border-radius: 8px; padding: 10px 12px; }
.stuck-item.resolved { background: #eef3e6; opacity: .75; }
.layer-done { color: var(--ok); }
</style>
