<template>
  <section class="page">
    <div class="page-header">
      <div>
        <h2>Multi-Agent 管理</h2>
        <p>每个 Multi-Agent 拥有独立的场景和意图配置，外部接入通过 key 关联。</p>
      </div>
      <button class="button primary" type="button" @click="openCreate">
        <Plus :size="16" />
        创建
      </button>
    </div>

    <div class="grid card-grid">
      <article v-for="item in multiAgents" :key="item.id" class="item-card">
        <div class="item-card-header">
          <div>
            <h3 class="item-title">{{ item.name }}</h3>
            <p class="item-desc">{{ item.description || '暂无描述' }}</p>
          </div>
          <div class="stat-icon" :style="{ color: item.color || undefined }">
            <Boxes :size="21" />
          </div>
        </div>

        <div class="chip-row">
          <span v-if="item.is_default" class="badge success">默认</span>
          <span :class="['badge', item.is_active ? 'info' : 'danger']">{{ item.is_active ? '启用' : '禁用' }}</span>
          <span class="badge">{{ item.scene_count || 0 }} 场景</span>
          <span class="badge">{{ item.intent_count || 0 }} 意图</span>
        </div>

        <div>
          <div class="muted" style="font-size: 12px; margin-bottom: 4px;">multi_agents_key</div>
          <button class="button ghost mono" type="button" title="复制 key" @click="copyKey(item.multi_agents_key)">
            <Copy :size="14" />
            {{ item.multi_agents_key || '-' }}
          </button>
        </div>

        <div class="actions">
          <button class="button ghost" type="button" @click="openEdit(item)">
            <Pencil :size="15" />
            编辑
          </button>
          <button class="button ghost" type="button" :disabled="item.is_default" @click="setDefault(item)">
            <CheckCircle2 :size="15" />
            默认
          </button>
          <button class="button danger" type="button" :disabled="item.is_default || multiAgents.length === 1" @click="remove(item)">
            <Trash2 :size="15" />
            删除
          </button>
        </div>
      </article>
      <div v-if="multiAgents.length === 0" class="empty">暂无 Multi-Agent</div>
    </div>

    <Modal v-model="modalOpen" :title="editingId ? '编辑 Multi-Agent' : '创建 Multi-Agent'">
      <div class="form-grid">
        <label class="field">
          <span>名称 *</span>
          <input v-model.trim="form.name" placeholder="例如：金融咨询系统" />
        </label>
        <label class="field">
          <span>图标</span>
          <input v-model.trim="form.icon" placeholder="可填 emoji 或图标 URL" />
        </label>
        <label class="field full">
          <span>描述</span>
          <textarea v-model.trim="form.description" placeholder="描述用途和覆盖业务范围"></textarea>
        </label>
        <label class="field">
          <span>主题色</span>
          <input v-model="form.color" type="color" />
        </label>
        <label class="field">
          <span>状态</span>
          <select v-model="form.is_active" :disabled="form.is_default">
            <option :value="true">启用</option>
            <option :value="false">禁用</option>
          </select>
        </label>
        <label class="switch-row field full">
          <input v-model="form.is_default" type="checkbox" style="width: 18px;" />
          <span>设为默认 Multi-Agent</span>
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
import { onMounted, reactive, ref, watch } from 'vue';
import { Boxes, CheckCircle2, Copy, Pencil, Plus, Save, Trash2 } from 'lucide-vue-next';
import Modal from '../components/Modal.vue';
import { api } from '../api/client';
import { useToast } from '../composables/useToast';

const toast = useToast();
const multiAgents = ref([]);
const modalOpen = ref(false);
const editingId = ref('');
const form = reactive({
  name: '',
  description: '',
  icon: '',
  color: '#c41230',
  is_default: false,
  is_active: true
});

function resetForm() {
  Object.assign(form, {
    name: '',
    description: '',
    icon: '',
    color: '#c41230',
    is_default: false,
    is_active: true
  });
}

function clearSelectedMultiAgentCache() {
  localStorage.removeItem('intent-recognition.multiAgentId');
}

watch(
  () => form.is_default,
  (isDefault) => {
    if (isDefault) {
      form.is_active = true;
    }
  }
);

async function load() {
  try {
    multiAgents.value = await api.multiAgents();
  } catch (error) {
    toast.error(`加载失败：${error.message}`);
  }
}

function openCreate() {
  editingId.value = '';
  resetForm();
  modalOpen.value = true;
}

function openEdit(item) {
  editingId.value = item.id;
  Object.assign(form, {
    name: item.name || '',
    description: item.description || '',
    icon: item.icon || '',
    color: item.color || '#c41230',
    is_default: Boolean(item.is_default),
    is_active: Boolean(item.is_active)
  });
  modalOpen.value = true;
}

async function submit() {
  if (!form.name) {
    toast.info('名称不能为空');
    return;
  }
  try {
    const payload = { ...form };
    if (editingId.value) {
      await api.updateMultiAgent(editingId.value, payload);
    } else {
      await api.createMultiAgent(payload);
    }
    if (payload.is_default) {
      clearSelectedMultiAgentCache();
    }
    modalOpen.value = false;
    toast.success('保存成功');
    await load();
  } catch (error) {
    toast.error(`保存失败：${error.message}`);
  }
}

async function setDefault(item) {
  try {
    await api.setDefaultMultiAgent(item.id);
    clearSelectedMultiAgentCache();
    toast.success('默认系统已更新');
    await load();
  } catch (error) {
    toast.error(`设置失败：${error.message}`);
  }
}

async function remove(item) {
  if (!window.confirm(`确定删除「${item.name}」吗？其下场景和意图也会被删除。`)) {
    return;
  }
  try {
    const willResetToSingleDefault = multiAgents.value.length === 2;
    await api.deleteMultiAgent(item.id);
    if (willResetToSingleDefault) {
      clearSelectedMultiAgentCache();
    }
    toast.success('删除成功');
    await load();
  } catch (error) {
    toast.error(`删除失败：${error.message}`);
  }
}

async function copyKey(value) {
  if (!value) {
    return;
  }
  await navigator.clipboard.writeText(value);
  toast.success('multi_agents_key 已复制');
}

onMounted(load);
</script>
