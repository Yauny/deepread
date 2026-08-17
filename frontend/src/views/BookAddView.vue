<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { createStore, StoreError } from '@/store/store'

const router = useRouter()
const store = createStore()

const form = reactive({ title: '', author: '' })
const submitting = ref(false)

async function onSubmit() {
  if (!form.title.trim()) {
    ElMessage.warning('书名不能为空')
    return
  }
  submitting.value = true
  try {
    const book = await store.addBook({ title: form.title.trim(), author: form.author.trim() })
    ElMessage.success(`《${book.title}》已加入书库`)
    router.push('/books')
  } catch (e) {
    if (e instanceof StoreError) {
      // LIMIT_REACHED 等错误文案由后端提供（PRD 9.1）
      ElMessage.error(e.message)
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div style="max-width: 560px">
    <div class="page-head">
      <h1>添加书籍</h1>
      <el-button @click="router.push('/books')">返回书库</el-button>
    </div>

    <el-form label-position="top" @submit.prevent="onSubmit">
      <el-form-item label="书名（必填）" required>
        <el-input
          v-model="form.title"
          placeholder="输入书名"
          maxlength="100"
          show-word-limit
          clearable
        />
      </el-form-item>
      <el-form-item label="作者（选填）">
        <el-input v-model="form.author" placeholder="输入作者" maxlength="50" clearable />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" native-type="submit" :loading="submitting">
          添加书籍
        </el-button>
      </el-form-item>
    </el-form>
  </div>
</template>
