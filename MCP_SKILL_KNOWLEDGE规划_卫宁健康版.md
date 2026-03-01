# 医疗机构多智能体平台 - MCP接口、Skill与知识库规划

**最终确认版本**  
- HIS厂商：卫宁健康 (Winning Health)
- 外部AI：腾讯觅影 + 迈瑞启元
- 试点科室：检验科
- 编制日期：2025-01-29

---

## 一、卫宁健康HIS对接规范

### 1.1 卫宁健康产品线

| 产品 | 接口方式 | 特点 |
|------|---------|------|
| 卫宁科技WinCloud | REST API + 中间件 | 云化架构，微服务 |
| 卫宁医院信息系统 | HL7 v2.x + WebService | 传统架构 |
| 卫宁基层医疗 | FHIR R4 | 区域健康平台 |

### 1.2 卫宁健康标准接口

#### 患者信息接口
```
接口地址: /api/his/patient/info
认证方式: OAuth 2.0 / API Key
数据格式: JSON
```

```json
// 请求
{
  "patient_id": "P00123456",
  "id_type": "ID_CARD" // 身份证
}

// 响应
{
  "patient_id": "P00123456",
  "name": "张三",
  "gender": "M",
  "birth_date": "1985-03-15",
  "id_number": "310***********1234",
  "phone": "138****5678",
  "address": "上海市静安区***",
  "medical_insurance_id": "310***5678"
}
```

#### 检验结果接口
```
接口地址: /api/his/lab/result
认证方式: OAuth 2.0
数据格式: JSON
```

```json
// 响应
{
  "lab_no": "L20250129001",
  "patient_id": "P00123456",
  "test_items": [
    {
      "item_code": "WBC",
      "item_name": "白细胞计数",
      "result": "6.5",
      "unit": "10^9/L",
      "reference_range": "4.0-10.0",
      "flag": "N" // N正常, H高, L低
    },
    {
      "item_code": "RBC",
      "item_name": "红细胞计数",
      "result": "4.2",
      "unit": "10^12/L",
      "reference_range": "3.5-5.5",
      "flag": "N"
    }
  ],
  "report_time": "2025-01-29T10:30:00Z",
  "status": "FINAL"
}
```

---

## 二、MCP接口清单（卫宁健康版）

### 2.1 内部系统MCP

| MCP ID | 名称 | 协议 | 优先级 |
|--------|------|------|--------|
| `mcp_weining_patient` | 卫宁患者信息 | REST | P0 |
| `mcp_weining_lab_result` | 卫宁检验结果 | REST | P0 |
| `mcp_weining_prescription` | 卫宁处方信息 | REST | P1 |
| `mcp_weining_medical_record` | 卫宁病历信息 | REST | P1 |
| `mcp_weining_appointment` | 卫宁预约挂号 | REST | P2 |

### 2.2 外部AI MCP

| MCP ID | 名称 | 功能 | 优先级 |
|--------|------|------|--------|
| `mcp_tencent_miying_diagnose` | 腾讯觅影-辅助诊断 | 疾病推断 | P1 |
| `mcp_tencent_miying_report` | 腾讯觅影-报告结构化 | 字段提取 | P1 |
| `mcp_tencent_miying_image` | 腾讯觅影-影像质控 | 质量评估 | P2 |
| `mcp_mindray_qiyuan_note` | 迈瑞启元-病历生成 | 自动书写 | P1 |
| `mcp_mindray_qiyuan_knowledge` | 迈瑞启元-知识查询 | 指南检索 | P2 |

### 2.3 LLM MCP

| MCP ID | 名称 | 模型 | 优先级 |
|--------|------|------|--------|
| `mcp_llm_qianwen` | 阿里千问 | Qwen-Max | P0 |
| `mcp_llm_duobao` | 百度文心 | ERNIE-4 | P1 |

---

## 三、检验科场景Skill设计

### 3.1 检验业务流程

```
患者挂号 → 医生开单 → 标本采集 → 物流运输 → 实验室分析 → 结果审核 → 报告发布 → Agent解读
```

### 3.2 检验科专用Skills

#### P0 原子技能

| Skill ID | 名称 | 功能 | 调用链 |
|----------|------|------|--------|
| `skill_lab_order_query` | 检验单查询 | 获取患者检验医嘱 | → Weining Lab API |
| `skill_lab_result_fetch` | 检验结果获取 | 获取最新检验结果 | → Weining Lab API |
| `skill_lab_result_interpret` | 检验结果解读 | AI分析指标含义 | → LLM |
| `skill_lab_abnormal_alert` | 异常结果预警 | 标记异常指标 | → LLM |

#### P1 组合技能

| Skill ID | 名称 | 组成 | 场景 |
|-----------|------|------|------|
| `skill_lab_full_report` | 完整检验报告 | order_query + result_fetch + interpret + abnormal_alert | 检验报告解读 |
| `skill_lab_comparison` | 历史对比 | result_fetch(多次) + 趋势分析 | 指标趋势分析 |

### 3.3 检验指标知识库

| 类别 | 示例指标 | 知识内容 |
|------|---------|---------|
| 血常规 | WBC, RBC, PLT, HGB | 参考值、临床意义、影响因素 |
| 尿常规 | PH, PRO, GLU, KET | 异常提示、可能疾病 |
| 生化 | ALT, AST, TBIL, CRE | 肝功能/肾功能评估 |
| 免疫 | HBsAg, HCV, HIV | 传染病筛查解读 |
| 肿瘤标志物 | AFP, CEA, CA125 | 癌症筛查指标解读 |

---

## 四、实施计划（检验科试点）

### 第一周：基础MCP对接

| 任务 | 负责 | 交付物 |
|------|------|--------|
| 卫宁健康API对接规范确认 | 院方 | 接口文档 |
| MCP接口框架开发 | 开发 | MCP接口CRUD |
| 卫宁患者信息MCP | 开发 | `mcp_weining_patient` |
| 卫宁检验结果MCP | 开发 | `mcp_weining_lab_result` |
| 阿里千问LLM MCP | 开发 | `mcp_llm_qianwen` |

### 第二周：Skill开发

| 任务 | 负责 | 交付物 |
|------|------|--------|
| 检验结果解读Skill | 开发 | `skill_lab_result_interpret` |
| 异常预警Skill | 开发 | `skill_lab_abnormal_alert` |
| 完整报告Skill | 开发 | `skill_lab_full_report` |
| 检验知识库初始化 | 产品 | 血/尿/生化指标数据 |
| 单元测试 | 测试 | 测试报告 |

### 第三周：集成测试

| 任务 | 负责 | 交付物 |
|------|------|--------|
| 端到端测试 | 测试 | 测试报告 |
| 试点科室培训 | 产品 | 培训材料 |
| 试运行 | 院方 | 问题反馈 |
| 优化迭代 | 开发 | Bug修复 |

---

## 五、检验场景数据流

```
┌─────────────────────────────────────────────────────────────────┐
│                     检验科Agent工作流                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. 医生/患者发起查询请求                                        │
│                    │                                             │
│                    ▼                                             │
│  2. skill_lab_order_query ──→ MCP:卫宁 ──→ 获取检验医嘱         │
│                    │                                             │
│                    ▼                                             │
│  3. skill_lab_result_fetch ──→ MCP:卫宁 ──→ 获取检验结果        │
│                    │                                             │
│                    ▼                                             │
│  4. skill_lab_result_interpret ──→ MCP:千问 ──→ AI解读         │
│                    │                                             │
│                    ▼                                             │
│  5. 知识库检索 ──→ 参考值/临床意义                               │
│                    │                                             │
│                    ▼                                             │
│  6. skill_lab_abnormal_alert ──→ 异常指标标记                   │
│                    │                                             │
│                    ▼                                             │
│  7. 生成完整报告 ──→ 返回给用户                                  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 六、MCP配置模板

### 卫宁健康MCP配置

```json
{
  "name": "卫宁检验结果接口",
  "endpoint": "https://his.weining.com/api/v1/lab/result",
  "auth_config": {
    "type": "oauth2",
    "client_id": "{{WEINING_CLIENT_ID}}",
    "client_secret": "{{WEINING_CLIENT_SECRET}}",
    "token_url": "https://his.weining.com/oauth/token",
    "scope": "lab.read"
  },
  "params": {
    "api_version": "v1",
    "hospital_id": "H001"
  },
  "rate_limit": 500
}
```

### 腾讯觅影MCP配置

```json
{
  "name": "腾讯觅影AI辅助诊断",
  "endpoint": "https://ai.tencent.com/medical/v1/diagnosis",
  "auth_config": {
    "type": "api_key",
    "header": "X-Auth-Token",
    "secret_id": "{{TENCENT_SECRET_ID}}",
    "secret_key": "{{TENCENT_SECRET_KEY}}"
  },
  "params": {
    "model": "miying_pro",
    "language": "zh-CN"
  }
}
```

### 迈瑞启元MCP配置

```json
{
  "name": "迈瑞启元病历生成",
  "endpoint": "http://192.168.1.100:8080/api/v1/note",
  "auth_config": {
    "type": "bearer_token",
    "token": "{{MINDRAY_TOKEN}}"
  },
  "params": {
    "model": "qiyuan_note_v2",
    "template": "lab_report"
  }
}
```

---

## 七、后续扩展

### 7.1 第二批MCP（扩展到其他科室）

| 科室 | MCP | 场景 |
|------|-----|------|
| 影像科 | `mcp_pacs_*` | 影像浏览、分析 |
| 药房 | `mcp_weining_prescription` | 处方审核 |
| 门诊 | `mcp_weining_appointment` | 预约管理 |

### 7.2 迈瑞启元ICU场景（未来）

| MCP | 功能 |
|-----|------|
| `mcp_mindray_qiyuan_icd` | 病情趋势预测 |
| `mcp_mindray_qiyuan_risk` | 风险预警 |

---

*规划完成，待确认后启动实施*