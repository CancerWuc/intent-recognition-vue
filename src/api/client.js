const API_BASE_KEY = 'intent-recognition.apiBaseUrl';
const TOKEN_KEY = 'intent-recognition.outerAuthToken';

const defaultApiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';
const defaultToken = import.meta.env.VITE_OUTER_AUTH_TOKEN || '';

export function getApiBaseUrl() {
  return localStorage.getItem(API_BASE_KEY) || defaultApiBaseUrl;
}

export function setApiBaseUrl(value) {
  const normalized = String(value || '').trim().replace(/\/$/, '');
  if (normalized) {
    localStorage.setItem(API_BASE_KEY, normalized);
  }
}

export function getOuterAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || defaultToken;
}

export function setOuterAuthToken(value) {
  const token = String(value || '').trim();
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function headers(extra = {}) {
  const result = { ...extra };
  const token = getOuterAuthToken();
  if (token) {
    result.outerAuthToken = token;
  }
  return result;
}

function normalizePath(path) {
  return path.startsWith('/') ? path : `/${path}`;
}

function apiUrl(path) {
  return `${getApiBaseUrl()}${normalizePath(path)}`;
}

async function parseJson(response) {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    return { code: response.status, msg: text, data: null };
  }
}

function isSuccessCode(code) {
  const normalized = Number(code);
  if (!Number.isFinite(normalized)) {
    return false;
  }
  return normalized === 0 || (normalized >= 200 && normalized < 300);
}

function responseMessage(payload, fallback = '请求失败') {
  return payload?.msg || payload?.message || fallback;
}

export async function request(path, options = {}) {
  const hasBody = options.body !== undefined;
  const response = await fetch(apiUrl(path), {
    ...options,
    headers: headers({
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }),
    body: hasBody ? JSON.stringify(options.body) : undefined
  });
  const data = await parseJson(response);
  if (!response.ok) {
    const message = responseMessage(data, `HTTP ${response.status}`);
    throw new Error(message);
  }
  if (data && typeof data === 'object' && 'code' in data && !isSuccessCode(data.code)) {
    throw new Error(responseMessage(data));
  }
  return data?.data ?? data;
}

export async function streamRequest(path, body, callbacks = {}, signal) {
  const response = await fetch(apiUrl(path), {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
    signal
  });
  if (!response.ok) {
    const payload = await parseJson(response);
    throw new Error(responseMessage(payload, `HTTP ${response.status}`));
  }
  if (!response.body) {
    throw new Error('当前浏览器不支持流式响应');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  function consumeBuffer(flush = false) {
    const normalized = flush ? buffer : buffer.replace(/\r\n/g, '\n');
    const separator = '\n\n';
    const segments = normalized.split(separator);
    const pending = flush ? '' : segments.pop() || '';

    for (const segment of segments) {
      const lines = segment.split(/\r?\n/);
      let raw = '';
      let sawComment = false;

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          continue;
        }
        if (trimmed.startsWith(':')) {
          sawComment = true;
          continue;
        }
        if (!trimmed.startsWith('data:')) {
          continue;
        }
        raw += `${raw ? '\n' : ''}${trimmed.slice(5).trim()}`;
      }

      if (sawComment) {
        callbacks.onConnected?.();
      }
      if (!raw) {
        continue;
      }
      if (raw === '[DONE]') {
        callbacks.onDone?.();
        return { done: true, buffer: '' };
      }
      try {
        const event = JSON.parse(raw);
        const eventType = event.event;
        if (eventType === 'heartbeat') {
          callbacks.onConnected?.();
        } else if (eventType === 'recognizing') {
          callbacks.onPhase?.('recognizing', event);
        } else if (eventType === 'executing') {
          callbacks.onPhase?.('executing', event);
          if (event.data) {
            callbacks.onMeta?.(event.data, event);
          }
        } else if (eventType === 'content') {
          if (Object.prototype.hasOwnProperty.call(event.data || {}, 'content')) {
            callbacks.onChunk?.(event.data.content, event);
          }
        } else if (eventType === 'suggestions') {
          callbacks.onSuggestions?.(event.data?.items || [], event);
        } else if (eventType === 'done') {
          callbacks.onDone?.();
          return { done: true, buffer: '' };
        } else if (eventType === 'error') {
          callbacks.onError?.(responseMessage(event.data, '流式响应失败'), event);
        }
      } catch (error) {
        callbacks.onRaw?.(raw);
      }
    }

    return { done: false, buffer: pending };
  }

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const consumed = consumeBuffer(done);
    buffer = consumed.buffer;
    if (consumed.done) {
      return;
    }
    if (done) {
      break;
    }
  }
}

export const api = {
  multiAgents: () => request('/intrecognize/multi-agents'),
  getMultiAgent: (id) => request(`/intrecognize/multi-agents/${encodeURIComponent(id)}`),
  createMultiAgent: (payload) => request('/intrecognize/multi-agents', { method: 'POST', body: payload }),
  updateMultiAgent: (id, payload) => request(`/intrecognize/multi-agents/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteMultiAgent: (id) => request(`/intrecognize/multi-agents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setDefaultMultiAgent: (id) => request(`/intrecognize/multi-agents/${encodeURIComponent(id)}/set-default`, { method: 'POST' }),

  scenes: (multiAgentId) => request(multiAgentId ? `/intrecognize/scenes?multi_agent_id=${encodeURIComponent(multiAgentId)}` : '/intrecognize/scenes'),
  createScene: (payload) => request('/intrecognize/scenes', { method: 'POST', body: payload }),
  updateScene: (id, payload) => request(`/intrecognize/scenes/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteScene: (id) => request(`/intrecognize/scenes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  intents: (sceneId) => request(sceneId ? `/intrecognize/intents?scene_id=${encodeURIComponent(sceneId)}` : '/intrecognize/intents'),
  createIntent: (payload) => request('/intrecognize/intents', { method: 'POST', body: payload }),
  updateIntent: (id, payload) => request(`/intrecognize/intents/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteIntent: (id) => request(`/intrecognize/intents/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  agents: () => request('/intrecognize/agents'),
  getAgent: (id) => request(`/intrecognize/agents/${encodeURIComponent(id)}`),
  createAgent: (payload) => request('/intrecognize/agents', { method: 'POST', body: payload }),
  updateAgent: (id, payload) => request(`/intrecognize/agents/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteAgent: (id) => request(`/intrecognize/agents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  testAgent: (id, input) => request(`/intrecognize/agents/${encodeURIComponent(id)}/test`, { method: 'POST', body: { input } }),

  recognize: (payload) => request('/intrecognize/recognize', { method: 'POST', body: payload }),
  debugRecognize: (payload) => request('/intrecognize/debug/recognize', { method: 'POST', body: payload }),

  newSession: () => request('/intrecognize/session/new', { method: 'POST' }),
  sessions: () => request('/intrecognize/session/list'),
  sessionHistory: (sessionId) => request(`/intrecognize/session/history?session_id=${encodeURIComponent(sessionId)}`),
  clearSession: (sessionId) => request('/intrecognize/session/clear', { method: 'POST', body: { session_id: sessionId } }),

  mappings: (key) => request(key ? `/multi/agent?multi_agents_key=${encodeURIComponent(key)}` : '/multi/agent'),
  createMapping: (payload) => request('/multi/agent', { method: 'POST', body: payload }),
  updateMapping: (id, payload) => request(`/multi/agent/${encodeURIComponent(id)}/update`, { method: 'POST', body: payload }),
  deleteMapping: (id) => request(`/multi/agent/${encodeURIComponent(id)}/delete`, { method: 'POST' })
};
