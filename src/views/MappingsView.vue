<template>
  <section class="page">
    <div class="page-header">
      <div>
        <h2>外部接入映射</h2>
        <p>维护外部系统传入的 `multi_agents_id` 与内部 `multi_agents_key` 的映射。</p>
      </div>
      <button class="button primary" type="button" @click="openCreate">
        <Plus :size="16" />
        新增映射
      </button>
    </div>

    <div class="panel toolbar">
      <div class="toolbar-left">
        <label class="field" style="min-width: 280px;">
          <span>按 Multi-Agent 过滤</span>
          <select v-model="filterKey" @change="loadMappings">
            <option value="">全部</option>
            <option v-for="item in multiAgents" :key="item.id" :value="item.multi_agents_key">
              {{ item.name }}
            </option>
          </select>
        </label>
      </div>
      <button class="button ghost" type="button" @click="reloadAll">
        <RefreshCw :size="16" />
        刷新
      </button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>multi_agents_id</th>
            <th>绑定 Multi-Agent</th>
            <th>multi_agents_key</th>
            <th>状态</th>
            <th>描述</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in mappings" :key="item.multi_agents_id">
            <td><code class="mono">{{ item.multi_agents_id }}</code></td>
            <td>{{ multiAgentName(item.multi_agents_key) }}</td>
            <td>
              <button class="button ghost mono" type="button" title="复制 key" @click="copy(item.multi_agents_key)">
                <Copy :size="14" />
                {{ item.multi_agents_key }}
              </button>
            </td>
            <td>
              <span :class="['badge', item.status === 1 ? 'success' : 'danger']">
                {{ item.status === 1 ? '启用' : '禁用' }}
              </span>
            </td>
            <td>{{ item.description || '-' }}</td>
            <td>
              <div class="actions">
                <button class="button ghost" type="button" @click="openEdit(item)">
                  <Pencil :size="14" />
                  编辑
                </button>
                <button class="button danger" type="button" @click="remove(item)">
                  <Trash2 :size="14" />
                  删除
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="mappings.length === 0">
            <td colspan="6">
              <div class="empty">暂无外部接入映射</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Modal v-model="modalOpen" :title="editingId ? '编辑映射' : '新增映射'">
      <div class="form-grid one">
        <label class="field">
          <span>multi_agents_id *</span>
          <input v-model.trim="form.multi_agents_id" :disabled="Boolean(editingId)" placeholder="外部系统传入的接入 ID" />
        </label>
        <label class="field">
          <span>内部 Multi-Agent *</span>
          <select v-model="form.multi_agents_key">
            <option value="">请选择</option>
            <option v-for="item in multiAgents" :key="item.id" :value="item.multi_agents_key">{{ item.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>状态</span>
          <select v-model.number="form.status">
            <option :value="1">启用</option>
            <option :value="0">禁用</option>
          </select>
        </label>
        <label class="field">
          <span>描述</span>
          <textarea v-model.trim="form.description"></textarea>
        </label>
      </div>
      <template #footer>
        <button class="button ghost" type="button" @click="modalOpen = false">取消</button>
        <button class="button primary" type="button" @click="submit">
          <Save :size="16" />
          保存
        </button>
      </template>
    </Modal>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { Copy, Pencil, Plus, RefreshCw, Save, Trash2 } from 'lucide-vue-next';
import Modal from '../components/Modal.vue';
import { api } from '../api/client';
import { useToast } from '../composables/useToast';

const toast = useToast();
const multiAgents = ref([]);
const mappings = ref([]);
const filterKey = ref('');
const modalOpen = ref(false);
const editingId = ref('');
const form = reactive({
  multi_agents_id: '',
  multi_agents_key: '',
  status: 1,
  description: ''
});

function resetForm() {
  Object.assign(form, {
    multi_agents_id: '',
    multi_agents_key: filterKey.value || '',
    status: 1,
    description: ''
  });
}

function multiAgentName(key) {
  return multiAgents.value.find((item) => item.multi_agents_key === key)?.name || '-';
}

async function reloadAll() {
  try {
    multiAgents.value = await api.multiAgents();
    await loadMappings();
  } catch (error) {
    toast.error(`加载失败：${error.message}`);
  }
}

async function loadMappings() {
  try {
    mappings.value = await api.mappings(filterKey.value || undefined);
  } catch (error) {
    toast.error(`加载映射失败：${error.message}`);
  }
}

function openCreate() {
  editingId.value = '';
  resetForm();
  modalOpen.value = true;
}

function openEdit(item) {
  editingId.value = item.multi_agents_id;
  Object.assign(form, {
    multi_agents_id: item.multi_agents_id,
    multi_agents_key: item.multi_agents_key,
    status: item.status,
    description: item.description || ''
  });
  modalOpen.value = true;
}

async function submit() {
  if (!form.multi_agents_id || !form.multi_agents_key) {
    toast.info('multi_agents_id 和内部 Multi-Agent 必填');
    return;
  }
  try {
    if (editingId.value) {
      await api.updateMapping(editingId.value, { ...form });
    } else {
      await api.createMapping({ ...form });
    }
    modalOpen.value = false;
    toast.success('映射已保存');
    await loadMappings();
  } catch (error) {
    toast.error(`保存映射失败：${error.message}`);
  }
}

async function remove(item) {
  if (!window.confirm(`确定删除映射「${item.multi_agents_id}」吗？`)) {
    return;
  }
  try {
    await api.deleteMapping(item.multi_agents_id);
    toast.success('映射已删除');
    await loadMappings();
  } catch (error) {
    toast.error(`删除映射失败：${error.message}`);
  }
}

async function copy(value) {
  await navigator.clipboard.writeText(value || '');
  toast.success('已复制');
}

onMounted(reloadAll);
</script>

