<template>
  <section class="page">
    <div class="page-header">
      <div>
        <h2>Agent 管理</h2>
        <p>配置实际执行端。external_model 统一使用系统全局模型配置，Hi-Agent 使用当前 Agent 的专属连接信息。</p>
      </div>
      <button class="button primary" type="button" @click="openCreate">
        <Plus :size="16" />
        创建 Agent
      </button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>名称</th>
            <th>调用模式</th>
            <th>能力</th>
            <th>描述</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="agent in agents" :key="agent.id">
            <td><code class="mono">{{ agent.id }}</code></td>
            <td>{{ agent.name }}</td>
            <td>
              <span :class="['badge', agent.call_mode === 'hi_agent' ? 'info' : '']">
                {{ agent.call_mode === 'hi_agent' ? 'Hi-Agent' : '外部模型' }}
              </span>
            </td>
            <td>
              <div class="chip-row">
                <span v-for="cap in agent.capabilities" :key="cap" class="tag">{{ cap }}</span>
                <span v-if="!agent.capabilities?.length" class="muted">暂无</span>
              </div>
            </td>
            <td>{{ agent.description || '-' }}</td>
            <td>
              <div class="actions">
                <button class="button ghost" type="button" @click="openEdit(agent)">
                  <Pencil :size="14" />
                  编辑
                </button>
                <button class="button ghost" type="button" @click="openTest(agent)">
                  <Play :size="14" />
                  测试
                </button>
                <button class="button danger" type="button" @click="remove(agent)">
                  <Trash2 :size="14" />
                  删除
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="agents.length === 0">
            <td colspan="6">
              <div class="empty">暂无 Agent</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Modal v-model="modalOpen" :title="editingId ? '编辑 Agent' : '创建 Agent'" size="wide">
      <div class="form-grid">
        <label class="field">
          <span>Agent ID</span>
          <input v-model.trim="form.id" :disabled="Boolean(editingId)" placeholder="留空由后端生成" />
        </label>
        <label class="field">
          <span>名称 *</span>
          <input v-model.trim="form.name" />
        </label>
        <label class="field full">
          <span>描述</span>
          <textarea v-model.trim="form.description"></textarea>
        </label>
        <label class="field full">
          <span>Prompt</span>
          <textarea v-model.trim="form.prompt" rows="6"></textarea>
        </label>
        <div class="field full">
          <span>能力</span>
          <TagInput v-model="form.capabilities" placeholder="输入能力" />
        </div>

        <div class="field full">
          <span>调用模式</span>
          <div class="segmented">
            <button type="button" :class="{ active: form.call_mode === 'external_model' }" @click="setCallMode('external_model')">
              外部模型
            </button>
            <button type="button" :class="{ active: form.call_mode === 'hi_agent' }" @click="setCallMode('hi_agent')">
              Hi-Agent
            </button>
          </div>
        </div>

        <template v-if="form.call_mode === 'external_model'">
          <div class="field full">
            <span>连接说明</span>
            <div class="muted">当前模式会直接使用后端全局 LLM 配置，不读取这个 Agent 已保存的 API URL、模型名称和 API Key。</div>
          </div>
          <label class="field">
            <span>最大 Token</span>
            <input v-model.number="form.max_tokens" type="number" min="4096" />
          </label>
        </template>

        <template v-else>
          <label class="field">
            <span>Hi-Agent API URL *</span>
            <input v-model.trim="form.api_url" />
          </label>
          <label class="field">
            <span>Hi-Agent ID *</span>
            <input v-model.trim="form.hi_agent_id" />
          </label>
          <label class="field">
            <span>API Key *</span>
            <input v-model.trim="form.api_key" type="password" />
          </label>
          <label class="field">
            <span>最大 Token</span>
            <input v-model.number="form.max_tokens" type="number" min="4096" />
          </label>
        </template>

        <label class="field full">
          <span>parameters JSON</span>
          <textarea
            v-model.trim="parametersText"
            :placeholder="parametersPlaceholder"
          ></textarea>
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

    <Modal v-model="testOpen" title="测试 Agent">
      <div class="form-grid one">
        <label class="field">
          <span>当前 Agent</span>
          <input :value="testingAgent?.name || ''" disabled />
        </label>
        <label class="field">
          <span>测试输入</span>
          <input v-model.trim="testInput" placeholder="输入测试内容" @keydown.enter="submitTest" />
        </label>
        <div class="result-item">
          <span>测试结果</span>
          <div style="white-space: pre-wrap;">{{ testResult || '等待测试' }}</div>
        </div>
      </div>
      <template #footer>
        <button class="button ghost" type="button" @click="testOpen = false">关闭</button>
        <button class="button primary" type="button" :disabled="testing" @click="submitTest">
          <Play :size="16" />
          {{ testing ? '测试中' : '测试' }}
        </button>
      </template>
    </Modal>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { Pencil, Play, Plus, Save, Trash2 } from 'lucide-vue-next';
import Modal from '../components/Modal.vue';
import TagInput from '../components/TagInput.vue';
import { api } from '../api/client';
import { useToast } from '../composables/useToast';

const toast = useToast();
const agents = ref([]);
const modalOpen = ref(false);
const editingId = ref('');
const parametersText = ref('{}');
const testOpen = ref(false);
const testingAgent = ref(null);
const testInput = ref('');
const testResult = ref('');
const testing = ref(false);
const parametersPlaceholder = ref('{}');

const form = reactive({
  id: '',
  name: '',
  description: '',
  prompt: '',
  capabilities: [],
  parameters: {},
  call_mode: 'external_model',
  api_key: '',
  model_name: '',
  api_url: '',
  hi_agent_id: '',
  max_tokens: 4096
});

function resetForm() {
  Object.assign(form, {
    id: '',
    name: '',
    description: '',
    prompt: '',
    capabilities: [],
    parameters: {},
    call_mode: 'external_model',
    api_key: '',
    model_name: '',
    api_url: '',
    hi_agent_id: '',
    max_tokens: 4096
  });
  parametersText.value = '{}';
  parametersPlaceholder.value = '{}';
}

async function load() {
  try {
    agents.value = await api.agents();
  } catch (error) {
    toast.error(`加载 Agent 失败：${error.message}`);
  }
}

function openCreate() {
  editingId.value = '';
  resetForm();
  modalOpen.value = true;
}

function openEdit(agent) {
  editingId.value = agent.id;
  Object.assign(form, {
    id: agent.id,
    name: agent.name || '',
    description: agent.description || '',
    prompt: agent.prompt || '',
    capabilities: [...(agent.capabilities || [])],
    parameters: agent.parameters || {},
    call_mode: agent.call_mode || 'external_model',
    api_key: agent.api_key || '',
    model_name: agent.model_name || '',
    api_url: agent.api_url || '',
    hi_agent_id: agent.hi_agent_id || '',
    max_tokens: agent.max_tokens || 4096
  });
  parametersText.value = JSON.stringify(form.parameters || {}, null, 2);
  parametersPlaceholder.value = form.call_mode === 'hi_agent'
    ? '{"hi_agent_headers":{"cap_user_name":"your-user","oasis_access_token":"your-token"}}'
    : '{}';
  modalOpen.value = true;
}

function setCallMode(mode) {
  form.call_mode = mode;
  parametersPlaceholder.value = mode === 'hi_agent'
    ? '{"hi_agent_headers":{"cap_user_name":"your-user","oasis_access_token":"your-token"}}'
    : '{}';
}

function buildPayload() {
  let parameters = {};
  try {
    parameters = parametersText.value ? JSON.parse(parametersText.value) : {};
  } catch (error) {
    throw new Error('parameters JSON 格式不正确');
  }
  return {
    id: form.id || undefined,
    name: form.name,
    description: form.description,
    prompt: form.prompt,
    capabilities: form.capabilities,
    parameters,
    call_mode: form.call_mode,
    api_key: form.call_mode === 'hi_agent' ? form.api_key || null : undefined,
    model_name: form.call_mode === 'hi_agent' ? form.model_name || null : undefined,
    api_url: form.call_mode === 'hi_agent' ? form.api_url || null : undefined,
    hi_agent_id: form.call_mode === 'hi_agent' ? form.hi_agent_id || null : undefined,
    max_tokens: Math.max(form.max_tokens || 4096, 4096)
  };
}

async function submit() {
  if (!form.name) {
    toast.info('Agent 名称不能为空');
    return;
  }
  if (form.call_mode === 'hi_agent' && (!form.api_url || !form.api_key || !form.hi_agent_id)) {
    toast.info('Hi-Agent 模式需要 API URL、API Key 和 Hi-Agent ID');
    return;
  }
  try {
    const payload = buildPayload();
    if (editingId.value) {
      await api.updateAgent(editingId.value, payload);
    } else {
      await api.createAgent(payload);
    }
    modalOpen.value = false;
    toast.success('Agent 已保存');
    await load();
  } catch (error) {
    toast.error(`保存 Agent 失败：${error.message}`);
  }
}

function openTest(agent) {
  testingAgent.value = agent;
  testInput.value = '';
  testResult.value = '';
  testOpen.value = true;
}

async function submitTest() {
  if (!testingAgent.value || !testInput.value) {
    toast.info('请输入测试内容');
    return;
  }
  testing.value = true;
  testResult.value = '测试中...';
  try {
    const payload = await api.testAgent(testingAgent.value.id, testInput.value);
    testResult.value = payload.response || '无返回';
  } catch (error) {
    testResult.value = `测试失败：${error.message}`;
  } finally {
    testing.value = false;
  }
}

async function remove(agent) {
  if (!window.confirm(`确定删除 Agent「${agent.name}」吗？`)) {
    return;
  }
  try {
    await api.deleteAgent(agent.id);
    toast.success('Agent 已删除');
    await load();
  } catch (error) {
    toast.error(`删除 Agent 失败：${error.message}`);
  }
}

onMounted(load);
</script>
