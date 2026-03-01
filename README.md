# 企业业务多Agent协同工作平台

> 一岗一Agent · 一主一协调 · 三级自治 · 全域集成

## 项目简介

企业级多Agent协同工作平台，支持500+Agent并发在线，实现岗位驱动的智能Agent管理、L2/L3/L4三级人机协同、统一能力中心和企业系统集成。

## 技术栈

| 层 | 技术 |
|---|------|
| 后端 | Go 1.23 + Gin + GORM + PostgreSQL + Redis |
| 前端 | React 18 + TypeScript + Ant Design 5 + Zustand + ECharts |
| 部署 | Docker Compose + Nginx |

## 快速启动

### Docker 一键启动

```bash
docker compose up -d
```

访问：
- 前端: http://localhost:3000
- API: http://localhost:8090
- 默认账号: admin / admin123

### 本地开发

```bash
# 1. 启动数据库
docker compose up -d postgres redis

# 2. 启动后端
cd backend && go run ./cmd/api/

# 3. 启动前端
cd frontend && npm install && npm run dev
```

## 项目结构

```
├── backend/                 # Go 后端
│   ├── cmd/api/main.go     # 入口 + 种子数据
│   ├── config/             # 环境变量配置
│   ├── internal/
│   │   ├── model/          # GORM 数据模型 (18张表)
│   │   ├── database/       # 数据库初始化
│   │   ├── handler/        # 路由处理器
│   │   ├── middleware/     # JWT认证 + CORS
│   │   └── websocket/      # WebSocket管理
│   └── Dockerfile
├── frontend/               # React 前端
│   ├── src/
│   │   ├── api/client.ts   # API客户端
│   │   ├── types/          # TypeScript类型
│   │   ├── stores/         # Zustand状态管理
│   │   ├── components/     # 公共组件
│   │   └── pages/          # 13个页面
│   └── Dockerfile
├── docker-compose.yml      # 容器编排
└── Makefile               # 开发命令
```

## 核心功能

### Agent管理
- Agent CRUD + 四组件(工作空间/记忆/身份/操作系统)
- 主协调Agent全局调度
- 批量管理 + 状态监控

### 人机协同
- **L2**: 人主导，Agent辅助
- **L3**: Agent自主，人监视
- **L4**: Agent全自治，人审计

### 能力中心
- Skill技能管理(原子/组合)
- 统一知识库
- MCP接口中心

### 组织架构
- 部门/岗位/Agent 三元绑定
- 一岗一Agent映射

### 监控审计
- Agent健康监控
- 全链路操作日志
- 异常告警

## API概览

| 模块 | 端点 | 说明 |
|------|------|------|
| 认证 | POST /api/v1/auth/login | 登录 |
| Agent | GET/POST /api/v1/agents | Agent管理 |
| 组织 | GET /api/v1/org/tree | 组织架构 |
| 协同 | POST /api/v1/collab/chat | 人机对话 |
| 技能 | GET /api/v1/skills | 技能中心 |
| 知识 | GET /api/v1/knowledge | 知识库 |
| MCP | GET /api/v1/mcp | MCP接口 |
| 监控 | GET /api/v1/monitor/dashboard | 监控面板 |
| 公共 | GET /api/v1/public/stats | 统计数据 |

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| SERVER_PORT | 8090 | 服务端口 |
| DB_HOST | localhost | 数据库地址 |
| DB_PORT | 5432 | 数据库端口 |
| DB_USER | agent_admin | 数据库用户 |
| DB_PASSWORD | agent_admin_123 | 数据库密码 |
| DB_NAME | multi_agent_platform | 数据库名 |
| REDIS_HOST | localhost | Redis地址 |
| JWT_SECRET | multi-agent-secret-key | JWT密钥 |

## License

MIT
