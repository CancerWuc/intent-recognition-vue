<template>
  <section class="chat-layout">
    <aside class="panel session-panel">
      <div class="session-panel-head">
        <div>
          <p class="eyebrow">会话</p>
          <h2>对话列表</h2>
          <p class="panel-subtitle">{{ sessions.length }} 个会话</p>
        </div>
        <button class="button primary session-create-button" type="button" title="新建会话" @click="createSession">
          <Plus :size="17" />
          <span>新建对话</span>
        </button>
      </div>
      <div class="session-list">
        <button
          v-for="session in sessions"
          :key="session.session_id"
          class="session-item"
          :class="{ active: session.session_id === currentSessionId }"
          type="button"
          @click="selectSession(session.session_id)"
        >
          <strong class="mono">{{ shortId(session.session_id) }}</strong>
          <span class="muted">{{ session.latest_message || '空会话' }}</span>
        </button>
        <div v-if="sessions.length === 0" class="empty">暂无会话</div>
      </div>
    </aside>

    <main class="panel chat-panel">
      <div class="chat-hero">
        <div class="chat-hero-copy">
          <h2>iservice 智能客服助手</h2>
          <div v-if="currentSessionId" class="hero-meta">
            <span class="service-pill subtle">{{ shortId(currentSessionId) }}</span>
          </div>
        </div>
        <div class="chat-hero-actions">
          <select v-model="selectedMultiAgentId" title="选择服务">
            <option value="">全部服务</option>
            <option v-for="item in activeMultiAgents" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
          <button class="button ghost" type="button" :disabled="!currentSessionId || streaming" @click="clearCurrentSession">
            <Trash2 :size="16" />
            清空
          </button>
        </div>
      </div>

      <div ref="messagesEl" class="messages">
        <div v-for="message in messages" :key="message.id" class="message" :class="message.role">
          <div class="message-meta">
            <span v-if="message.role === 'user'">你</span>
            <span v-else-if="message.agentName">{{ message.agentName }}</span>
            <span v-else>助手</span>
          </div>
          <div
            v-if="message.role === 'assistant' && message.content"
            class="message-content markdown-content"
            v-html="renderAssistantContent(message.content)"
          ></div>
          <div v-else class="message-content" :class="{ placeholder: !message.content }">{{ message.content || '正在准备回复...' }}</div>
          <div v-if="message.role === 'assistant' && message.suggestions?.length" class="suggestion-cards">
            <button
              v-for="suggestion in message.suggestions"
              :key="suggestion"
              class="suggestion-card"
              type="button"
              :disabled="streaming"
              @click="askSuggestion(suggestion)"
            >
              {{ suggestion }}
            </button>
          </div>
        </div>
        <div v-if="statusText" class="message assistant status-message">
          <span class="status-spinner" aria-hidden="true"></span>
          <span class="loading-dots">{{ statusText }}</span>
        </div>
      </div>

      <div class="composer">
        <div class="composer-input">
          <input
            v-model.trim="draft"
            :disabled="streaming"
            placeholder="请输入您的问题，例如：查询贵州茅台的股票信息"
            @keydown.enter="send"
          />
          <div class="composer-caption">{{ streaming ? '回复生成中，请稍候。' : '按 Enter 发送，系统会结合当前会话上下文继续回答。' }}</div>
        </div>
        <button v-if="!streaming" class="button primary" type="button" @click="send">
          <Send :size="16" />
          发送
        </button>
        <button v-else class="button danger" type="button" @click="stop">
          <Square :size="16" />
          停止
        </button>
      </div>
    </main>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Plus, Send, Square, Trash2 } from 'lucide-vue-next';
import { api, streamRequest } from '../api/client';
import { useToast } from '../composables/useToast';

const toast = useToast();
const sessions = ref([]);
const multiAgents = ref([]);
const messages = ref([]);
const draft = ref('');
const currentSessionId = ref(localStorage.getItem('intent-recognition.sessionId') || '');
const selectedMultiAgentId = ref(localStorage.getItem('intent-recognition.multiAgentId') || '');
const streaming = ref(false);
const statusText = ref('');
const messagesEl = ref(null);
let abortController = null;
let sendSeq = 0;

const activeMultiAgents = computed(() => multiAgents.value.filter((item) => item.is_active));

watch(selectedMultiAgentId, (value) => {
  localStorage.setItem('intent-recognition.multiAgentId', value || '');
});

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function applyInlineMarkdown(value) {
  return value
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function renderAssistantContent(content) {
  const normalized = escapeHtml(content || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return '';
  }

  const lines = normalized.split('\n');
  const blocks = [];
  let paragraph = [];
  let listItems = [];
  let listType = '';

  function flushParagraph() {
    if (!paragraph.length) {
      return;
    }
    blocks.push(`<p>${applyInlineMarkdown(paragraph.join('<br>'))}</p>`);
    paragraph = [];
  }

  function flushList() {
    if (!listItems.length) {
      return;
    }
    const tag = listType || 'ul';
    blocks.push(`<${tag}>${listItems.map((item) => `<li>${applyInlineMarkdown(item)}</li>`).join('')}</${tag}>`);
    listItems = [];
    listType = '';
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      const level = Math.min(headingMatch[1].length, 3);
      blocks.push(`<h${level}>${applyInlineMarkdown(headingMatch[2])}</h${level}>`);
      continue;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      flushParagraph();
      if (listType && listType !== 'ol') {
        flushList();
      }
      listType = 'ol';
      listItems.push(orderedMatch[1]);
      continue;
    }

    const unorderedMatch = line.match(/^[-*]\s+(.+)$/);
    if (unorderedMatch) {
      flushParagraph();
      if (listType && listType !== 'ul') {
        flushList();
      }
      listType = 'ul';
      listItems.push(unorderedMatch[1]);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();

  return blocks.join('');
}

function shortId(value) {
  return value ? `会话 ${value.slice(0, 8)}` : '新会话';
}

function addMessage(role, content, agentName = '') {
  messages.value.push({
    id: `${Date.now()}-${Math.random()}`,
    role,
    content,
    agentName,
    suggestions: []
  });
  scrollToBottom();
}

function askSuggestion(suggestion) {
  if (streaming.value) {
    return;
  }
  draft.value = suggestion;
  send();
}

async function scrollToBottom() {
  await nextTick();
  if (messagesEl.value) {
    messagesEl.value.scrollTop = messagesEl.value.scrollHeight;
  }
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

async function loadSessions() {
  try {
    const payload = await api.sessions();
    sessions.value = payload.sessions || [];
  } catch (error) {
    toast.error(`加载会话失败：${error.message}`);
  }
}

async function createSession() {
  try {
    const payload = await api.newSession();
    currentSessionId.value = payload.session_id;
    localStorage.setItem('intent-recognition.sessionId', currentSessionId.value);
    messages.value = [];
    addMessage('assistant', '你好！我是 iservice 智能客服助手，请问有什么可以帮助你的？');
    await loadSessions();
  } catch (error) {
    toast.error(`创建会话失败：${error.message}`);
  }
}

async function selectSession(sessionId) {
  if (streaming.value) {
    toast.info('当前正在生成，请先停止');
    return;
  }
  currentSessionId.value = sessionId;
  localStorage.setItem('intent-recognition.sessionId', sessionId);
  await loadHistory(sessionId);
  await loadSessions();
}

async function loadHistory(sessionId) {
  try {
    const payload = await api.sessionHistory(sessionId);
    messages.value = [];
    for (const item of payload.history || []) {
      if (item.user_input) {
        addMessage('user', item.user_input);
      }
      if (item.response && item.response !== '新会话') {
        addMessage('assistant', item.response, item.agent_name || '');
      }
    }
    if (messages.value.length === 0) {
      addMessage('assistant', '你好！我是 iservice 智能客服助手，请问有什么可以帮助你的？');
    }
  } catch (error) {
    toast.error(`加载会话历史失败：${error.message}`);
  }
}

async function clearCurrentSession() {
  if (!currentSessionId.value || !window.confirm('确定清空当前会话吗？')) {
    return;
  }
  try {
    await api.clearSession(currentSessionId.value);
    messages.value = [];
    addMessage('assistant', '当前会话已清空。');
    await loadSessions();
  } catch (error) {
    toast.error(`清空会话失败：${error.message}`);
  }
}

async function send() {
  if (!draft.value || streaming.value) {
    return;
  }
  const currentSeq = ++sendSeq;
  if (!currentSessionId.value) {
    await createSession();
  }
  const userInput = draft.value;
  draft.value = '';
  addMessage('user', userInput);
  streaming.value = true;
  statusText.value = '正在识别意图中';

  try {
    const assistant = {
      id: `${Date.now()}-${Math.random()}`,
      role: 'assistant',
      content: '',
      agentName: '',
      suggestions: []
    };
    messages.value.push(assistant);
    const assistantIndex = messages.value.length - 1;
    abortController = new AbortController();
    let pendingContent = '';
    let flushScheduled = false;

    function flushPending() {
      flushScheduled = false;
      if (currentSeq !== sendSeq || !pendingContent) {
        return;
      }
      messages.value[assistantIndex].content += pendingContent;
      pendingContent = '';
      scrollToBottom();
    }

    function enqueueChunk(chunk) {
      pendingContent += chunk;
      if (!flushScheduled) {
        flushScheduled = true;
        requestAnimationFrame(flushPending);
      }
    }

    await streamRequest(
      '/intrecognize/recognize/execute/auto/stream',
      {
        input: userInput,
        multi_agent_id: selectedMultiAgentId.value || null,
        session_id: currentSessionId.value
      },
      {
        onConnected: () => {
          if (currentSeq === sendSeq) {
            statusText.value = '正在识别意图中';
          }
        },
        onPhase: (phase) => {
          if (currentSeq !== sendSeq) {
            return;
          }
          if (phase === 'recognizing') {
            statusText.value = '正在识别意图中';
          } else if (phase === 'executing') {
            statusText.value = '正在生成回答';
          }
        },
        onMeta: (meta) => {
          if (currentSeq !== sendSeq) {
            return;
          }
          messages.value[assistantIndex].agentName = meta.agent_name || meta.agent_id || '';
          const assignedAgent = meta.agent_name || meta.agent_id;
          statusText.value = assignedAgent ? `分配给 ${assignedAgent}` : '正在生成回答';
        },
        onChunk: (chunk) => {
          if (currentSeq !== sendSeq) {
            return;
          }
          statusText.value = '';
          enqueueChunk(chunk);
        },
        onError: (message) => {
          if (currentSeq !== sendSeq) {
            return;
          }
          flushPending();
          messages.value[assistantIndex].content += `\n错误：${message}`;
        },
        onSuggestions: (items) => {
          if (currentSeq !== sendSeq) {
            return;
          }
          messages.value[assistantIndex].suggestions = items.filter(Boolean);
          scrollToBottom();
        },
        onDone: () => {
          flushPending();
          statusText.value = '';
        }
      },
      abortController.signal
    );
    flushPending();
    if (!messages.value[assistantIndex].content) {
      messages.value[assistantIndex].content = 'Agent 未返回内容。';
    }
    await loadSessions();
  } catch (error) {
    if (error.name !== 'AbortError') {
      addMessage('assistant', `请求失败：${error.message}`);
    }
  } finally {
    streaming.value = false;
    statusText.value = '';
    abortController = null;
    scrollToBottom();
  }
}

function stop() {
  sendSeq += 1;
  abortController?.abort();
  statusText.value = '';
  streaming.value = false;
}

async function init() {
  await loadMultiAgents();
  await loadSessions();
  if (currentSessionId.value) {
    await loadHistory(currentSessionId.value);
  } else {
    await createSession();
  }
}

onMounted(init);
</script>
