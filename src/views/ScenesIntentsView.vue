<template>
  <section class="page">
    <div class="page-header">
      <div>
        <p class="eyebrow">双层识别</p>
        <h2>先看场景，再钻进意图</h2>
        <p>这一页改成两层浏览了。你先挑想看的场景，再展开看这个场景下面的意图和绑定关系。</p>
      </div>
      <button class="button primary" type="button" @click="openSceneCreate">
        <Plus :size="16" />
        创建场景
      </button>
    </div>

    <div class="panel toolbar">
      <div class="toolbar-left">
        <label class="field" style="min-width: 260px;">
          <span>Multi-Agent 过滤</span>
          <select v-model="filterMultiAgentId" @change="loadScenesAndIntents">
            <option value="">全部</option>
            <option v-for="item in multiAgents" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
      </div>
      <button class="button ghost" type="button" @click="reloadAll">
        <RefreshCw :size="16" />
        刷新
      </button>
    </div>

    <div class="scene-stack">
      <article v-for="scene in scenes" :key="scene.id" class="scene-card" :class="{ open: expandedSceneId === scene.id }">
        <div class="item-card-header">
          <button class="scene-summary" type="button" @click="toggleScene(scene.id)">
            <h3 class="item-title">{{ scene.name }}</h3>
            <p class="item-desc">{{ scene.description || '暂无描述' }}</p>
          </button>
          <div class="scene-side">
            <span class="badge scene-count-badge">{{ sceneIntents(scene.id).length }} 个意图</span>
            <button class="button ghost scene-toggle-button" type="button" @click="toggleScene(scene.id)">
              {{ expandedSceneId === scene.id ? '收起' : '展开' }}
            </button>
          </div>
        </div>

        <div class="chip-row scene-chip-row">
          <span v-for="keyword in scene.keywords" :key="keyword" class="tag">{{ keyword }}</span>
          <span v-if="!scene.keywords?.length" class="muted">这个场景还没配关键词</span>
        </div>

        <div class="actions scene-actions">
          <button class="button ghost" type="button" @click="openIntentCreate(scene)">
            <Plus :size="15" />
            新建意图
          </button>
          <button class="button ghost" type="button" @click="openSceneEdit(scene)">
            <Pencil :size="15" />
            编辑
          </button>
          <button class="button danger" type="button" @click="deleteScene(scene)">
            <Trash2 :size="15" />
            删除
          </button>
        </div>

        <div v-if="expandedSceneId === scene.id" class="scene-intent-panel">
          <div class="scene-intent-head">
            <h4>这个场景下的意图</h4>
            <p>{{ sceneIntents(scene.id).length ? '点开后就能继续维护每条意图。' : '先补一条意图，识别链路才会接得更完整。' }}</p>
          </div>
          <div v-if="sceneIntents(scene.id).length" class="scene-intent-list">
            <div v-for="intent in sceneIntents(scene.id)" :key="intent.id" class="intent-card">
              <div class="item-card-header">
                <div>
                  <strong>{{ intent.name }}</strong>
                  <p class="item-desc">{{ intent.description || '这条意图还没写说明。' }}</p>
                </div>
                <span class="badge info">{{ agentName(intent.agent_id) }}</span>
              </div>
              <div class="chip-row intent-chip-row">
                <span v-for="keyword in intent.keywords" :key="keyword" class="tag">{{ keyword }}</span>
                <span v-if="!intent.keywords?.length" class="muted">暂未添加关键词</span>
              </div>
              <div class="actions" style="margin-top: 10px;">
                <button class="button ghost" type="button" @click="openIntentEdit(intent)">
                  <Pencil :size="14" />
                  编辑
                </button>
                <button class="button danger" type="button" @click="deleteIntent(intent)">
                  <Trash2 :size="14" />
                  删除
                </button>
              </div>
            </div>
          </div>
          <div v-else class="empty">这个场景还没有意图，先加一条试试。</div>
        </div>
      </article>
      <div v-if="scenes.length === 0" class="empty">暂无场景</div>
    </div>

    <Modal v-model="sceneModalOpen" :title="editingSceneId ? '编辑场景' : '创建场景'" size="wide">
      <div class="form-grid">
        <label class="field">
          <span>场景 ID</span>
          <input v-model.trim="sceneForm.id" :disabled="Boolean(editingSceneId)" placeholder="留空由后端生成" />
        </label>
        <label class="field">
          <span>所属 Multi-Agent *</span>
          <select v-model="sceneForm.multi_agent_id">
            <option value="">请选择</option>
            <option v-for="item in multiAgents" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>场景名称 *</span>
          <input v-model.trim="sceneForm.name" />
        </label>
        <label class="field">
          <span>排序</span>
          <input v-model.number="sceneForm.sort_order" type="number" min="0" />
        </label>
        <label class="field full">
          <span>描述</span>
          <textarea v-model.trim="sceneForm.description"></textarea>
        </label>
        <div class="field full">
          <span>关键词</span>
          <TagInput v-model="sceneForm.keywords" placeholder="输入场景关键词" />
        </div>
        <div class="field full">
          <span>示例</span>
          <TagInput v-model="sceneForm.examples" placeholder="输入示例问法" />
        </div>
      </div>
      <template #footer>
        <button class="button ghost" type="button" @click="sceneModalOpen = false">取消</button>
        <button class="button primary" type="button" @click="submitScene">
          <Save :size="16" />
          保存
        </button>
      </template>
    </Modal>

    <Modal v-model="intentModalOpen" :title="editingIntentId ? '编辑意图' : '创建意图'" size="wide">
      <div class="form-grid">
        <label class="field">
          <span>意图 ID</span>
          <input v-model.trim="intentForm.id" :disabled="Boolean(editingIntentId)" placeholder="留空由后端生成" />
        </label>
        <label class="field">
          <span>所属场景 *</span>
          <select v-model="intentForm.scene_id">
            <option value="">请选择</option>
            <option v-for="scene in scenes" :key="scene.id" :value="scene.id">{{ scene.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>意图名称 *</span>
          <input v-model.trim="intentForm.name" />
        </label>
        <label class="field">
          <span>绑定 Agent</span>
          <select v-model="intentForm.agent_id">
            <option value="">无</option>
            <option v-for="agent in agents" :key="agent.id" :value="agent.id">{{ agent.name }}</option>
          </select>
        </label>
        <label class="field full">
          <span>描述</span>
          <textarea v-model.trim="intentForm.description"></textarea>
        </label>
        <div class="field full">
          <span>关键词</span>
          <TagInput v-model="intentForm.keywords" placeholder="输入意图关键词" />
        </div>
        <div class="field full">
          <span>示例</span>
          <TagInput v-model="intentForm.examples" placeholder="输入示例问法" />
        </div>
      </div>
      <template #footer>
        <button class="button ghost" type="button" @click="intentModalOpen = false">取消</button>
        <button class="button primary" type="button" @click="submitIntent">
          <Save :size="16" />
          保存
        </button>
      </template>
    </Modal>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { Pencil, Plus, RefreshCw, Save, Trash2 } from 'lucide-vue-next';
import Modal from '../components/Modal.vue';
import TagInput from '../components/TagInput.vue';
import { api } from '../api/client';
import { useToast } from '../composables/useToast';

const toast = useToast();
const multiAgents = ref([]);
const scenes = ref([]);
const intents = ref([]);
const agents = ref([]);
const filterMultiAgentId = ref(localStorage.getItem('intent-recognition.sceneFilter') || '');
const expandedSceneId = ref('');

const sceneModalOpen = ref(false);
const intentModalOpen = ref(false);
const editingSceneId = ref('');
const editingIntentId = ref('');

const sceneForm = reactive({
  id: '',
  multi_agent_id: '',
  name: '',
  description: '',
  keywords: [],
  examples: [],
  sort_order: 0
});

const intentForm = reactive({
  id: '',
  scene_id: '',
  name: '',
  description: '',
  keywords: [],
  examples: [],
  agent_id: ''
});

function resetSceneForm() {
  Object.assign(sceneForm, {
    id: '',
    multi_agent_id: filterMultiAgentId.value || '',
    name: '',
    description: '',
    keywords: [],
    examples: [],
    sort_order: 0
  });
}

function resetIntentForm(sceneId = '') {
  Object.assign(intentForm, {
    id: '',
    scene_id: sceneId,
    name: '',
    description: '',
    keywords: [],
    examples: [],
    agent_id: ''
  });
}

function sceneIntents(sceneId) {
  return intents.value.filter((item) => item.scene_id === sceneId);
}

function agentName(agentId) {
  if (!agentId) {
    return '未绑定';
  }
  return agents.value.find((item) => item.id === agentId)?.name || agentId;
}

async function reloadAll() {
  try {
    const [ma, ag] = await Promise.all([api.multiAgents(), api.agents()]);
    multiAgents.value = ma;
    agents.value = ag;
    await loadScenesAndIntents();
  } catch (error) {
    toast.error(`加载失败：${error.message}`);
  }
}

async function loadScenesAndIntents() {
  localStorage.setItem('intent-recognition.sceneFilter', filterMultiAgentId.value || '');
  try {
    const [sceneData, intentData] = await Promise.all([
      api.scenes(filterMultiAgentId.value || undefined),
      api.intents()
    ]);
    scenes.value = sceneData;
    if (!sceneData.some((item) => item.id === expandedSceneId.value)) {
      expandedSceneId.value = sceneData[0]?.id || '';
    }
    const sceneIds = new Set(sceneData.map((item) => item.id));
    intents.value = filterMultiAgentId.value ? intentData.filter((item) => sceneIds.has(item.scene_id)) : intentData;
  } catch (error) {
    toast.error(`加载场景意图失败：${error.message}`);
  }
}

function toggleScene(sceneId) {
  expandedSceneId.value = expandedSceneId.value === sceneId ? '' : sceneId;
}

function openSceneCreate() {
  editingSceneId.value = '';
  resetSceneForm();
  sceneModalOpen.value = true;
}

function openSceneEdit(scene) {
  editingSceneId.value = scene.id;
  Object.assign(sceneForm, {
    id: scene.id,
    multi_agent_id: scene.multi_agent_id || '',
    name: scene.name || '',
    description: scene.description || '',
    keywords: [...(scene.keywords || [])],
    examples: [...(scene.examples || [])],
    sort_order: scene.sort_order || 0
  });
  sceneModalOpen.value = true;
}

async function submitScene() {
  if (!sceneForm.name || !sceneForm.multi_agent_id) {
    toast.info('场景名称和所属 Multi-Agent 必填');
    return;
  }
  try {
    const payload = {
      multi_agent_id: sceneForm.multi_agent_id,
      name: sceneForm.name,
      description: sceneForm.description,
      keywords: sceneForm.keywords,
      examples: sceneForm.examples,
      sort_order: sceneForm.sort_order || 0
    };
    if (editingSceneId.value) {
      await api.updateScene(editingSceneId.value, payload);
    } else {
      await api.createScene({ ...payload, id: sceneForm.id || undefined });
    }
    sceneModalOpen.value = false;
    toast.success('场景已保存');
    await loadScenesAndIntents();
  } catch (error) {
    toast.error(`保存场景失败：${error.message}`);
  }
}

async function deleteScene(scene) {
  if (!window.confirm(`确定删除场景「${scene.name}」吗？其下意图也会删除。`)) {
    return;
  }
  try {
    await api.deleteScene(scene.id);
    toast.success('场景已删除');
    await loadScenesAndIntents();
  } catch (error) {
    toast.error(`删除场景失败：${error.message}`);
  }
}

function openIntentCreate(scene) {
  editingIntentId.value = '';
  resetIntentForm(scene.id);
  intentModalOpen.value = true;
}

function openIntentEdit(intent) {
  editingIntentId.value = intent.id;
  Object.assign(intentForm, {
    id: intent.id,
    scene_id: intent.scene_id || '',
    name: intent.name || '',
    description: intent.description || '',
    keywords: [...(intent.keywords || [])],
    examples: [...(intent.examples || [])],
    agent_id: intent.agent_id || ''
  });
  intentModalOpen.value = true;
}

async function submitIntent() {
  if (!intentForm.name || !intentForm.scene_id) {
    toast.info('意图名称和所属场景必填');
    return;
  }
  try {
    const payload = {
      scene_id: intentForm.scene_id,
      name: intentForm.name,
      description: intentForm.description,
      keywords: intentForm.keywords,
      examples: intentForm.examples,
      agent_id: intentForm.agent_id || null
    };
    if (editingIntentId.value) {
      await api.updateIntent(editingIntentId.value, payload);
    } else {
      await api.createIntent({ ...payload, id: intentForm.id || undefined });
    }
    intentModalOpen.value = false;
    toast.success('意图已保存');
    await loadScenesAndIntents();
  } catch (error) {
    toast.error(`保存意图失败：${error.message}`);
  }
}

async function deleteIntent(intent) {
  if (!window.confirm(`确定删除意图「${intent.name}」吗？`)) {
    return;
  }
  try {
    await api.deleteIntent(intent.id);
    toast.success('意图已删除');
    await loadScenesAndIntents();
  } catch (error) {
    toast.error(`删除意图失败：${error.message}`);
  }
}

onMounted(reloadAll);
</script>
