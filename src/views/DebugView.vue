<template>
  <section class="page">
    <div class="page-header">
      <div>
        <h2>意图识别调试</h2>
        <p>调用 `/intrecognize/debug/recognize`，只看识别结果，不执行 Agent。</p>
      </div>
      <button class="button ghost" type="button" @click="loadMultiAgents">
        <RefreshCw :size="16" />
        刷新系统
      </button>
    </div>

    <div class="panel">
      <div class="form-grid">
        <label class="field">
          <span>Multi-Agent</span>
          <select v-model="selectedMultiAgentId">
            <option value="">全部配置</option>
            <option v-for="item in activeMultiAgents" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
        <label class="field">
          <span>测试输入</span>
          <input v-model.trim="input" placeholder="例如：帮我诊断一下五粮液的股票" @keydown.enter="debug" />
        </label>
      </div>
      <div class="toolbar" style="margin-top: 14px;">
        <div class="toolbar-left">
          <span class="muted">识别优先走 Embedding，低置信度时 Java 后端会降级 LLM。</span>
        </div>
        <button class="button primary" type="button" :disabled="loading" @click="debug">
          <Bug :size="16" />
          {{ loading ? '识别中' : '开始调试' }}
        </button>
      </div>
    </div>

    <div v-if="result" class="panel">
      <h2>识别结果</h2>
      <div class="result-grid" style="margin-top: 14px;">
        <div class="result-item"><span>用户输入</span>{{ result.user_input || input }}</div>
        <div class="result-item"><span>识别方法</span>{{ methodLabel(result.recognition_method) }}</div>
        <div class="result-item"><span>场景</span>{{ result.scene || '-' }}</div>
        <div class="result-item"><span>意图</span>{{ result.intent || '-' }}</div>
        <div class="result-item"><span>Agent ID</span><code class="mono">{{ result.agent_id || '-' }}</code></div>
        <div class="result-item"><span>Agent 名称</span>{{ result.agent_name || '-' }}</div>
        <div class="result-item"><span>置信度</span>{{ confidence(result.confidence) }}</div>
        <div class="result-item"><span>推理说明</span>{{ result.reasoning || '-' }}</div>
      </div>
    </div>

    <div v-else class="empty">输入一句话后查看识别链路返回值</div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { Bug, RefreshCw } from 'lucide-vue-next';
import { api } from '../api/client';
import { useToast } from '../composables/useToast';

const toast = useToast();
const multiAgents = ref([]);
const selectedMultiAgentId = ref(localStorage.getItem('intent-recognition.multiAgentId') || '');
const input = ref('');
const result = ref(null);
const loading = ref(false);

const activeMultiAgents = computed(() => multiAgents.value.filter((item) => item.is_active));

watch(selectedMultiAgentId, (value) => {
  localStorage.setItem('intent-recognition.multiAgentId', value || '');
});

function methodLabel(value) {
  return value === 'embedding' ? 'Embedding 向量匹配' : value === 'llm' ? 'LLM 兜底推理' : value || '-';
}

function confidence(value) {
  return Number.isFinite(Number(value)) ? `${(Number(value) * 100).toFixed(2)}%` : '-';
}

async function loadMultiAgents() {
  try {
    multiAgents.value = await api.multiAgents();
    if (!selectedMultiAgentId.value) {
      const defaultAgent = activeMultiAgents.value.find((item) => item.is_default) || activeMultiAgents.value[0];
      selectedMultiAgentId.value = defaultAgent?.id || '';
    }
  } catch (error) {
    toast.error(`加载 Multi-Agent 失败：${error.message}`);
  }
}

async function debug() {
  if (!input.value) {
    toast.info('请输入测试内容');
    return;
  }
  loading.value = true;
  result.value = null;
  try {
    result.value = await api.debugRecognize({
      input: input.value,
      multi_agent_id: selectedMultiAgentId.value || null
    });
  } catch (error) {
    toast.error(`识别失败：${error.message}`);
  } finally {
    loading.value = false;
  }
}

onMounted(loadMultiAgents);
</script>
