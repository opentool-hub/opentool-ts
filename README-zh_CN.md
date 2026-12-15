# OpenTool TypeScript SDK

[English](README.md) | 中文

OpenTool 的 TypeScript SDK，可用于托管或调用兼容 OpenTool 的 Agent，包含 HTTP/JSON-RPC 客户端、服务端运行时和 JSON 规范加载器。本包专注于 OpenTool 协议，不包含 OpenTool daemon 管理客户端。

## 库入口

- `opentool-ts` - 完整 SDK
- `opentool-ts/opentool-server` - 服务端运行时、CLI 辅助类和工具抽象
- `opentool-ts/opentool-client` - HTTP 客户端、DTO 和 LLM 模型
- `opentool-ts/opentool-schema` - JSON 规范模型和加载器

## 快速开始

### 安装

```bash
npm install opentool-ts
```

### 从 2.x 迁移

3.0 移除了 `opentool-ts/opentool-daemon` 入口和 `DaemonClient` 等守护进程相关导出。服务启动时不再自动向守护进程注册。如果部署依赖注册，请在管理服务的进程中处理。

请从包根入口或 `opentool-ts/opentool-server` 等公开子路径导入，避免直接引用 `dist/src`。npm 包已包含编译后的 JavaScript 和 TypeScript 类型声明。

### 运行示例

1. 启动 OpenTool 服务端：`npm run dev:server`
2. 启动 OpenTool 客户端：`npm run dev:client`

## 开发

### 环境配置

```bash
npm install
npm run build
```

### 脚本命令

- `npm run build` - 构建 TypeScript 项目
- `npm run dev:server` - 运行示例服务端
- `npm run dev:client` - 运行示例客户端
- `npm run test` - 运行测试
- `npm run clean` - 清理构建产物

## 使用方法

### 服务端示例

```typescript
import 'reflect-metadata';
import {
  CliArguments,
  CliTool,
  OpenToolServer
} from 'opentool-ts/opentool-server';
import { MockTool } from './mock-tool';

const cliArguments = new CliArguments(process.argv.slice(2))
  .addCustomMultiOption('seed');

const tool: CliTool = new MockTool();
const server = new OpenToolServer(tool, '0.0.1', {
  cliArguments
});

await server.start();
```

服务端也支持通过 `CliArguments` 覆盖启动参数：

```typescript
const cliArguments = new CliArguments(process.argv.slice(2));
const server = new OpenToolServer(tool, "0.0.1", { cliArguments });
```

### 客户端示例

```typescript
import 'reflect-metadata';
import { Client, OpenToolClient, FunctionCall, ToolReturn, VersionDto, OpenTool } from 'opentool-ts/opentool-client';

const client: Client = new OpenToolClient({ 
  apiKey: "your-api-key" 
});

try {
  // 检查版本
  const version: VersionDto = await client.version();
  console.log(version.toJson());

  // 调用函数
  const functionCall = new FunctionCall("callId-0", "count", {});
  const result: ToolReturn = await client.call(functionCall);
  console.log(result.toJson());

  // 加载 OpenTool 规范
  const openTool: OpenTool | null = await client.load();
  console.log(openTool?.toJson());
} catch (error) {
  console.error('客户端错误:', error);
}
```

## 配置说明

- 默认端口为 `9627`
- 内置 CLI 参数：`--opentoolServerTag`、`--opentoolServerHost`、`--opentoolServerPort`、可重复的 `--opentoolServerApiKeys`
- 客户端和服务端都支持自定义端口
- 工具需要实现 `call`，也可选实现 `init`、`streamCall`、`load`、`dispose`
- `CliTool` 可先在 `initArgs` 中处理解析后的 CLI 参数，再在 `init` 中拿到最终参数
- 建议使用 OpenTool 规范的 JSON 格式描述工具

## API 参考

### 核心模型

- `OpenTool`：主要的 OpenTool 规范模型
- `FunctionModel`：函数定义模型
- `Parameter`：函数参数模型
- `Return`：返回值模型
- `Schema`：具有类型验证的 JSON 模式模型
- `Info`：工具信息模型

### 客户端和服务端

- `OpenToolClient`：OpenTool 服务器的 HTTP 客户端
- `OpenToolServer`：HTTP 服务器实现
- `Controller`：服务器请求控制器
- `Tool`：抽象工具接口

### LLM 集成

- `FunctionCall`：函数调用请求模型
- `ToolReturn`：工具执行结果模型

### 工具类

- `OpenToolJsonLoader`：从 JSON 加载 OpenTool 规范
- `uniqueId()`：为请求生成唯一 ID

### 异常类

- `FunctionNotSupportedException`：不支持的函数
- `ToolBreakException`：工具执行错误
- `JsonParserException`：JSON 解析错误
- `ResponseNullException`：空响应错误
- `ErrorNullException`：空错误响应
- `OpenToolServerUnauthorizedException`：认证失败
- `OpenToolServerNoAccessException`：访问被拒绝

### 数据传输对象

- `VersionDto`：版本信息
- `JsonRPCHttpRequestBody`：JSON-RPC 请求格式
- `JsonRPCHttpResponseBody`：JSON-RPC 响应格式

## 系统要求

- Node.js >= 16.0.0
- TypeScript 5.0+

## 测试

- 运行测试：`npm run test`

## 依赖包

- `axios`：HTTP 客户端
- `express`：Web 服务器框架
- `uuid`：ID 生成
- `class-transformer`, `class-validator`：对象验证
- `reflect-metadata`：元数据反射支持
