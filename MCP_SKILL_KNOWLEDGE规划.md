# 医疗机构多智能体平台 - MCP接口、Skill与知识库规划

## 一、现状分析

### 1.1 当前系统架构
基于 `平台设计规划.md`，系统已具备：
- **Agent四组件**：Workspace、Memory、Identity、OS
- **能力中心**：Skill技能中心、Knowledge知识库、MCPInterface
- **人机协同**：L2/L3/L4三级自治
- **已定义模型**：`MCPInterface`, `SkillInfo`, `KnowledgeBase`

### 1.2 待完善能力
当前 `skill_handler.go` 仅有基础CRUD，缺少：
- **医疗系统专用MCP适配器**（HIS/LIS/PACS/EMR）
- **外部AI大模型对接**（腾讯觅影、迈瑞启元）
- **医疗场景Skill**（影像分析、病历生成、检验解读）
- **医疗知识库分类体系**

---

## 二、MCP接口规划

### 2.1 内部医疗系统对接

#### 2.1.1 HIS医院信息系统

| 接口名称 | 功能描述 | 协议标准 | 数据范围 |
|---------|---------|---------|---------|
| `mcp_his_patient` | 患者基本信息 | FHIR R4 / REST | 姓名、性别、年龄、ID、联系方式 |
| `mcp_his_medical_record` | 门诊/住院病历 | FHIR / REST | 诊断、医嘱、病程记录 |
| `mcp_his_prescription` | 处方信息 | REST | 药品、剂量、用法、用量 |
| `mcp_his_appointment` | 预约挂号 | REST | 排班、号源、预约状态 |
| `mcp_his_billing` | 费用结算 | REST | 费用明细、支付状态 |

**MCP配置模板：**
```json
{
  "name": "HIS患者信息接口",
  "endpoint": "https://his.hospital.com/api/v1/patient",
  "auth_config": {
    "type": "oauth2",
    "client_id": "{{HIS_CLIENT_ID}}",
    "client_secret": "{{HIS_CLIENT_SECRET}}",
    "token_url": "https://his.hospital.com/oauth/token"
  },
  "params": {
    "api_version": "v1",
    "data_format": "fhir_r4"
  },
  "rate_limit": 1000
}
```

#### 2.1.2 LIS检验信息系统

| 接口名称 | 功能描述 | 协议标准 | 数据范围 |
|---------|---------|---------|---------|
| `mcp_lis_order` | 检验项目下单 | HL7 v2.4 / REST | 检验项目条码、样本类型 |
| `mcp_lis_result` | 检验结果查询 | HL7 v2.4 / REST | 检验指标、数值、单位、参考值 |
| `mcp_lis_specimen` | 标本状态 | REST | 标本采集、运输、接收状态 |

**数据流：**
```
Agent → MCP:LIS → 检验设备(分析) → LIS系统 → 结果回传 → Agent解读
```

#### 2.1.3 PACS医学影像系统

| 接口名称 | 功能描述 | 协议标准 | 数据范围 |
|---------|---------|---------|---------|
| `mcp_pacs_image_query` | 影像检索 | DICOM WADO-RS | 患者影像列表 |
| `mcp_pacs_image_retrieve` | 影像获取 | DICOM WADO-RS | DICOM元数据、图像 |
| `mcp_pacs_worklist` | 影像工作列表 | DICOM MWL | 检查排程、设备分配 |
| `mcp_pacs_storage` | 影像归档 | DICOM STOW-RS | 影像存储确认 |

#### 2.1.4 EMR电子病历系统

| 接口名称 | 功能描述 | 协议标准 | 数据范围 |
|---------|---------|---------|---------|
| `mcp_emr_document` | 病历文档 | CDA / FHIR | 入院记录、手术记录、出院小结 |
| `mcp_emr_nursing` | 护理记录 | REST | 护理评估、护理措施 |
| `mcp_emr_allergy` | 过敏信息 | FHIR AllergyIntolerance | 药物过敏、食物过敏 |

### 2.2 外部AI大模型对接

#### 2.2.1 腾讯觅影AI辅诊

| 接口名称 | 功能描述 | API端点 | 能力 |
|---------|---------|---------|------|
| `mcp_tencent_miying_diagnose` | AI辅助诊断 | `ai.tencent.com/api/clinical-assistant` | 疾病推断、鉴别诊断 |
| `mcp_tencent_miying_report` | 医疗报告结构化 | `cloud.tencent.com/api/medical-report` | 报告字段提取 |
| `mcp_tencent_miying_image` | 影像质控 | `cloud.tencent.com/api/image-qc` | 影像质量评估 |

**对接配置：**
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

#### 2.2.2 迈瑞启元重症大模型

| 接口名称 | 功能描述 | 部署方式 | 能力 |
|---------|---------|---------|------|
| `mcp_mindray_qiyuan_icd` | 重症病情分析 | 本地部署 | 病情趋势预测、预警 |
| `mcp_mindray_qiyuan_note` | 病历自动生成 | 本地部署 | 病历书写、模板填充 |
| `mcp_mindray_qiyuan_knowledge` | 重症知识查询 | 本地部署 | 指南、文献检索 |

**对接配置（本地部署模式）：**
```json
{
  "name": "迈瑞启元重症大模型",
  "endpoint": "http://192.168.x.x:8080/api/v1",
  "auth_config": {
    "type": "bearer_token",
    "token": "{{MINDRAY_TOKEN}}"
  },
  "params": {
    "model": "qiyuan_icu_pro",
    "deployment": "on-premise"
  }
}
```

#### 2.2.3 通用LLM网关（可选）

| 接口名称 | 功能描述 | 支持模型 |
|---------|---------|---------|
| `mcp_llm_openai` | OpenAI API | GPT-4, GPT-3.5 |
| `mcp_llm_azure` | Azure OpenAI | GPT-4, GPT-3.5 |
| `mcp_llm_claude` | Anthropic Claude | Claude 3 Opus |
| `mcp_llm_qianwen` | 阿里千问 | Qwen-Turbo, Qwen-Max |
| `mcp_llm_duobao` | 百度文心一言 | ERNIE-Bot, ERNIE-4 |

### 2.3 MCP接口管理策略

```
┌─────────────────────────────────────────────────────────────┐
│                    MCP接口网关 (统一入口)                     │
├─────────────────────────────────────────────────────────────┤
│  鉴权层    │  限流层    │  协议转换层  │  日志审计层          │
│  OAuth2   │  TokenBucket│ HL7→REST   │  全链路追踪          │
└─────┬─────┴─────┬─────┴──────┬─────┴────────┬──────────────┘
      │           │            │              │
┌─────▼─────┐ ┌───▼────┐ ┌────▼─────┐ ┌─────▼─────┐
│   HIS     │ │  LIS   │ │  PACS    │ │  AI模型   │
│   MCP     │ │  MCP   │ │   MCP    │ │   MCP     │
└───────────┘ └────────┘ └──────────┘ └───────────┘
```

---

## 三、Skill技能规划

### 3.1 医疗原子技能（Atomic Skills）

| Skill ID | 名称 | 功能描述 | 调用MCP |
|---------|------|---------|---------|
| `skill_patient_query` | 患者信息查询 | 根据ID/姓名查询患者基本信息 | mcp_his_patient |
| `skill_medical_record_read` | 病历读取 | 获取门诊/住院病历内容 | mcp_his_medical_record |
| `skill_lab_result_interpret` | 检验结果解读 | 解析检验指标，提供正常/异常判断 | mcp_lis_result |
| `skill_image_analysis` | 影像分析 | 调用AI模型分析CT/MRI/X光 | mcp_tencent_miying_image |
| `skill_diagnosis_suggest` | 诊断建议 | AI辅助诊断建议生成 | mcp_tencent_miying_diagnose |
| `skill_prescription_check` | 处方审核 | 检查药物相互作用、剂量合理性 | mcp_his_prescription |
| `skill_note_generation` | 病历生成 | 自动生成规范化病历文档 | mcp_mindray_qiyuan_note |
| `skill_risk_alert` | 风险预警 | 重症风险评估与预警 | mcp_mindray_qiyuan_icd |

### 3.2 医疗组合技能（Composite Skills）

| Skill ID | 名称 | 组成原子技能 | 应用场景 |
|---------|------|-------------|---------|
| `skill_full_diagnosis` | 完整诊断流程 | patient_query + lab_result + image_analysis + diagnosis_suggest | 门诊/住院诊断 |
| `skill_icu_round` | ICU查房 | patient_query + lab_result + risk_alert + note_generation | 重症查房 |
| `skill_prescription_review` | 处方审查 | prescription_check + diagnosis_suggest + drug_interaction | 药房审方 |
| `skill_emergency_triage` | 急诊分诊 | patient_query + diagnosis_suggest + risk_alert | 急诊预检 |

### 3.3 Skill配置模型扩展

```go
// 扩展 SkillInfo 配置
type SkillConfig struct {
    // 基础信息
    SkillType        string   `json:"skill_type"` // atomic, composite
    Description      string   `json:"description"`
    
    // 能力定义
    Capabilities     []string `json:"capabilities"` // 能力标签
    
    // MCP依赖
    RequiredMCPs     []string `json:"required_mcps"` // 依赖的MCP接口ID
    
    // LLM要求
    MinLLMModel      string   `json:"min_llm_model"` // 最低要求模型
    PromptTemplate   string   `json:"prompt_template"` // 提示词模板
    
    // 执行参数
    Timeout          int      `json:"timeout"` // 超时毫秒
    RetryCount       int      `json:"retry_count"` // 重试次数
    RequiresHumanConfirm bool `json:"requires_human_confirm"` // 是否需要人工确认
    
    // 组合技能专用
    AtomicSkills     []string `json:"atomic_skills"` // 组成原子技能ID列表
    ExecutionOrder   string   `json:"execution_order"` // sequential, parallel, conditional
}
```

---

## 四、知识库规划

### 4.1 知识库分类体系

```
KnowledgeBase
├── 临床知识 (Clinical)
│   ├── 疾病诊疗指南
│   ├── 临床路径
│   ├── 专家共识
│   └── 药品说明书
├── 医学影像 (Imaging)
│   ├── 影像解剖图谱
│   ├── 病灶影像特征
│   ├── AI辅助诊断案例
│   └── PACS操作手册
├── 检验知识 (Laboratory)
│   ├── 检验项目参考值
│   ├── 标本采集指南
│   ├── 异常结果解读
│   └── 临床意义速查
├── 护理知识 (Nursing)
│   ├── 护理操作规范
│   ├── 护理评估量表
│   └── 护理安全警示
├── 药学知识 (Pharmacy)
│   ├── 药品相互作用
│   ├── 配伍禁忌
│   ├── 合理用药指南
│   └── 麻醉精神药品管理
├── 法规政策 (Policy)
│   ├── 医疗质量管理
│   ├── 医保政策
│   ├── 医疗纠纷处理
│   └── 执业规范
└── 运营管理 (Operations)
    ├── 绩效考核
    ├── 科室运营
    └── 应急预案
```

### 4.2 知识库向量化策略

| 知识类型 | 向量化方案 | 检索方式 |
|---------|-----------|---------|
| 疾病指南 | 全文向量化 + 摘要提取 | 语义相似度检索 |
| 检验参考值 | 结构化存储 + 字段索引 | 精确匹配 |
| 影像图谱 | 病灶特征向量化 + 图像embedding | 多模态检索 |
| 药品说明书 | 章节分段向量化 | 语义 + 关键词混合 |
| 法规政策 | 全文向量化 | 语义相似度检索 |

### 4.3 知识库权限控制

```go
type KnowledgePermissions struct {
    // 可见范围
    VisibleToRoles   []string `json:"visible_to_roles"`   // admin, doctor, nurse, pharmacist
    VisibleToDepts   []int    `json:"visible_to_depts"`   // 科室ID列表
    
    // 操作权限
    CanSearch        bool     `json:"can_search"`         // 可搜索
    CanView          bool     `json:"can_view"`           // 可查看详情
    CanExport        bool     `json:"can_export"`         // 可导出
    
    // 水印/脱敏
    EnableWatermark  bool     `json:"enable_watermark"`   // 开启水印
    RequireAudit     bool     `json:"require_audit"`      // 需要审计
}
```

---

## 五、实施优先级建议

### 5.1 第一阶段：基础MCP（1-2周）

| 优先级 | MCP | 说明 |
|-------|-----|------|
| P0 | `mcp_his_patient` | 患者信息是所有业务基础 |
| P0 | `mcp_llm_qianwen` | 通用LLM能力 |
| P1 | `mcp_lis_result` | 检验结果解读高频使用 |
| P1 | `mcp_tencent_miying_diagnose` | AI辅助诊断核心能力 |

### 5.2 第二阶段：医疗场景深化（2-3周）

| 优先级 | Skill | 说明 |
|-------|-------|------|
| P0 | `skill_patient_query` | 基础患者查询 |
| P0 | `skill_lab_result_interpret` | 检验结果解读 |
| P1 | `skill_full_diagnosis` | 组合技能：完整诊断 |
| P1 | `skill_image_analysis` | 影像分析 |

### 5.3 第三阶段：高级能力（2-3周）

| 优先级 | 能力 | 说明 |
|-------|------|------|
| P1 | `skill_icu_round` | ICU查房组合技能 |
| P1 | `mcp_mindray_qiyuan` | 迈瑞重症大模型 |
| P2 | 医疗知识库向量化 | RAG能力 |
| P2 | PACS影像DICOM对接 | 影像全流程 |

---

## 六、数据流架构示例

### 6.1 门诊诊断场景

```
用户(医生)
    │
    ▼
┌─────────────────────────────────────────────────────────┐
│  Agent (门诊医生Agent)                                   │
├─────────────────────────────────────────────────────────┤
│  1. 接收患者主诉                                         │
│         │                                               │
│         ▼                                               │
│  2. skill_patient_query ──→ MCP:HIS ──→ 获取患者信息    │
│         │                                               │
│         ▼                                               │
│  3. skill_lab_result_interpret ──→ MCP:LIS ──→ 检验结果 │
│         │                                               │
│         ▼                                               │
│  4. skill_image_analysis ──→ MCP:腾讯觅影 ──→ 影像分析  │
│         │                                               │
│         ▼                                               │
│  5. skill_diagnosis_suggest ──→ LLM ──→ 生成诊断建议    │
│         │                                               │
│         ▼                                               │
│  6. 知识库检索 ──→ RAG ──→ 相关指南/案例                │
│         │                                               │
│         ▼                                               │
│  7. 返回完整诊断报告 + 依据                              │
└─────────────────────────────────────────────────────────┘
    │
    ▼
用户(医生) ──→ 确认/修改 ──→ 开具处方
```

### 6.2 ICU重症监护场景

```
用户(ICU医生)
    │
    ▼
┌─────────────────────────────────────────────────────────┐
│  Agent (ICU重症Agent)                                    │
├─────────────────────────────────────────────────────────┤
│  1. 定时轮询患者数据                                     │
│         │                                               │
│         ▼                                               │
│  2. skill_patient_query ──→ MCP:HIS ──→ 实时患者状态    │
│         │                                               │
│         ▼                                               │
│  3. skill_lab_result ──→ MCP:LIS ──→ 最新检验指标       │
│         │                                               │
│         ▼                                               │
│  4. skill_risk_alert ──→ MCP:迈瑞启元 ──→ 风险预测      │
│         │                                               │
│         ▼                                               │
│  5. skill_note_generation ──→ MCP:迈瑞启元 ──→ 病历生成 │
│         │                                               │
│         ▼                                               │
│  6. 异常预警 ──→ 推送给值班医生                          │
└─────────────────────────────────────────────────────────┘
```

---

## 七、待确认事项

### 7.1 外部系统对接

| 问题 | 选项 |
|------|------|
| **HIS系统** | □ 已有具体HIS厂商(东软/卫宁/创业慧康...) □ 待选 □ 暂不接入 |
| **腾讯觅影** | □ 已签约 □ 评估中 □ 暂不需要 |
| **迈瑞启元** | □ 已采购ICU设备 □ 评估中 □ 暂不需要 |
| **LLM供应商** | □ 阿里云(千问) □ 百度(文心) □ Azure OpenAI □ 其他 |

### 7.2 部署模式

| 问题 | 选项 |
|------|------|
| **AI模型部署** | □ 云端API □ 本地私有化部署 □ 混合模式 |
| **数据敏感性** | □ 全部院内 □ 部分可上云 □ 视情况而定 |

### 7.3 实施范围

| 问题 | 选项 |
|------|------|
| **首批试点科室** | □ 全院 □ 内科 □ 检验科 □ 影像科 □ ICU |
| **优先场景** | □ 门诊辅助诊断 □ 检验结果解读 □ 影像分析 □ 病历生成 |

---

*规划版本：V1.0*  
*编制日期：2025-01-29*  
*待用户确认后实施*