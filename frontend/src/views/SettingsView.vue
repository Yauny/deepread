<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createStore, StoreError } from '@/store/store'

const store = createStore()
const fileInput = ref<HTMLInputElement | null>(null)

async function onExport() {
  try {
    const payload = await store.exportData()
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    a.href = url
    a.download = `deepread-backup-${today}.json`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success('已导出备份文件')
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
  }
}

function onImportClick() {
  fileInput.value?.click()
}

async function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const payload = JSON.parse(text)
    const result = await store.importData(payload)
    ElMessage.success(result.message)
  } catch (e) {
    if (e instanceof StoreError) ElMessage.error(e.message)
    else ElMessage.error('文件解析失败，请选择有效的备份 JSON')
  } finally {
    if (fileInput.value) fileInput.value.value = ''
  }
}

async function onReset() {
  try {
    await ElMessageBox.confirm(
      '确定要清除全部数据吗？此操作不可恢复。',
      '重置所有数据',
      { type: 'warning', confirmButtonText: '清除', cancelButtonText: '取消' },
    )
    await store.resetAll()
    ElMessage.success('已重置全部数据')
  } catch {
    /* 用户取消 */
  }
}
</script>

<template>
  <div style="max-width: 560px">
    <div class="page-head">
      <h1>设置</h1>
    </div>

    <div class="card">
      <h2>数据备份</h2>
      <div style="display: flex; gap: 12px; flex-wrap: wrap">
        <el-button @click="onExport">导出数据（JSON）</el-button>
        <el-button @click="onImportClick">导入数据（JSON）</el-button>
        <input
          ref="fileInput"
          type="file"
          accept="application/json"
          style="display: none"
          @change="onFileChange"
        />
      </div>
      <p class="muted" style="margin-top: 10px">
        导出为 JSON 文件作备份；导入时自动校验结构与迁移旧格式。
      </p>
    </div>

    <div class="card">
      <h2>危险区</h2>
      <el-button type="danger" plain @click="onReset">重置所有数据</el-button>
      <p class="muted" style="margin-top: 10px">
        清除本地全部书籍、层记录、闪回与卡住点，需二次确认。
      </p>
    </div>
  </div>
</template>
