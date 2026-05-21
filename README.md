# intent-recognition-vue

这是 `intent-recognition-java` 的前后端分离 Vue 3 前端，参考 Python 版 `Intent-Recognition/frontend` 的用户端和管理后台功能重新实现。

## 功能范围

- 用户端会话列表、Multi-Agent 选择、意图识别、Agent SSE 流式回复。
- 意图识别调试。
- Multi-Agent 管理。
- 场景和意图管理。
- Agent 管理、调用模式配置、Agent 测试。
- 外部接入映射 `/multi/agent` 管理。
- 运行时配置后端地址和 `outerAuthToken`。

## 启动

```powershell
cd D:\code\fx\intent-recognition-vue
npm install
npm run dev
```

默认访问：

```text
http://localhost:5174
```

默认后端地址：

```text
http://localhost:5001
```

可通过 `.env.local` 覆盖：

```env
VITE_API_BASE_URL=http://localhost:5001
VITE_OUTER_AUTH_TOKEN=
```

也可以在页面右上角的接口配置里临时修改，配置会写入浏览器 `localStorage`。

## 后端要求

请先启动 Java 后端：

```powershell
cd D:\code\fx\intent-recognition-java
mvn spring-boot:run
```

如果 `core-dep` 的 `TokenFilter` 拦截请求，需要在前端接口配置里填入可用的 `outerAuthToken`。

## 构建

```powershell
npm run build
```

构建产物输出到 `dist/`，可以由 Nginx 或任意静态服务器部署，后端仍独立部署。

