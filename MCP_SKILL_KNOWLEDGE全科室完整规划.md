# 医疗机构多智能体平台 - 全科室MCP接口、Skill与知识库完整规划

**项目信息**
- HIS厂商：卫宁健康 (Winning Health)
- 外部AI：腾讯觅影 + 迈瑞启元
- 编制日期：2025-01-29

---

## 一、科室组织架构

```
仁爱医院
├── 院长办公室
│   └── 院长
├── 临床科室
│   ├── 内科 (内科主任, 内科医师)
│   ├── 外科 (外科主任, 外科医师)
│   ├── 妇产科 (妇产科主任, 妇产科医师)
│   └── 儿科 (儿科主任, 儿科医师)
├── 医技科室
│   ├── 检验科 (检验科主任, 检验师)
│   ├── 影像科 (影像科主任, 影像技师)
│   └── 药剂科 (药剂科主任, 药剂师)
├── 护理部 (护理部主任, 护士长, 护士)
└── 行政后勤 (医务科主任, 会计, 人事专员)
```

---

## 二、全科室MCP接口总览

### 2.1 MCP接口矩阵（按科室）

| 科室 | MCP ID | 接口名称 | 功能描述 | 协议 | 优先级 |
|------|--------|---------|---------|------|--------|
| **通用** | `mcp_weining_patient` | 患者信息 | 基础信息查询 | REST | P0 |
| **通用** | `mcp_llm_qianwen` | 阿里千问 | LLM能力 | API | P0 |
| **通用** | `mcp_llm_duobao` | 百度文心 | LLM备选 | API | P1 |
| **通用** | `mcp_weining_appointment` | 预约挂号 | 排班/号源 | REST | P1 |
| **通用** | `mcp_weining_billing` | 费用结算 | 费用明细 | REST | P1 |
| **通用** | `mcp_tencent_miying_diagnose` | AI辅助诊断 | 疾病推断 | API | P1 |
| **内科** | `mcp_weining_medical_record` | 病历信息 | 门诊/住院病历 | REST | P1 |
| **内科** | `mcp_weining_prescription` | 处方信息 | 药品处方 | REST | P1 |
| **外科** | `mcp_weining_medical_record` | 病历信息 | 手术记录 | REST | P1 |
| **外科** | `mcp_emr_nursing` | 护理记录 | 术后护理 | REST | P2 |
| **妇产科** | `mcp_weining_obstetrics` | 产科信息 | 孕产妇管理 | REST | P1 |
| **儿科** | `mcp_weining_pediatric` | 儿科信息 | 儿童生长发育 | REST | P1 |
| **检验科** | `mcp_weining_lab_result` | 检验结果 | 指标数值 | REST | P0 |
| **检验科** | `mcp_weining_lab_order` | 检验医嘱 | 开单/条码 | REST | P0 |
| **影像科** | `mcp_pacs_image_query` | 影像检索 | DICOM查询 | DICOM | P1 |
| **影像科** | `mcp_pacs_image_retrieve` | 影像获取 | 图像读取 | DICOM | P1 |
| **影像科** | `mcp_tencent_miying_image` | 影像质控 | AI质控 | API | P1 |
| **药剂科** | `mcp_weining_drug` | 药品信息 | 库存/规格 | REST | P1 |
| **药剂科** | `mcp_drug_interaction` | 药物相互作用 | 配伍检查 | API | P2 |
| **药剂科** | `mcp_formulary` | 处方集 | 医保目录 | REST | P2 |
| **护理部** | `mcp_emr_nursing` | 护理记录 | 护理评估 | REST | P1 |
| **护理部** | `mcp_nursing_scale` | 护理量表 | 评估工具 | REST | P2 |
| **医务科** | `mcp_weining_quality` | 医疗质量 | 指标统计 | REST | P2 |
| **医务科** | `mcp_weining_adverse` | 不良事件 | 上报/分析 | REST | P2 |
| **财务科** | `mcp_weining_settlement` | 结账出院 | 结算处理 | REST | P2 |
| **财务科** | `mcp_weining_invoice` | 发票管理 | 电子发票 | REST | P2 |

### 2.2 外部AI MCP

| MCP ID | 名称 | 功能 | 适配科室 |
|--------|------|------|---------|
| `mcp_tencent_miying_diagnose` | 腾讯觅影-辅助诊断 | 疾病推断 | 全科 |
| `mcp_tencent_miying_report` | 腾讯觅影-报告结构化 | 字段提取 | 检验/影像 |
| `mcp_tencent_miying_image` | 腾讯觅影-影像分析 | CT/MRI分析 | 影像科 |
| `mcp_tencent_miying_pathology` | 腾讯觅影-病理分析 | 病理切片 | 检验科 |
| `mcp_mindray_qiyuan_note` | 迈瑞启元-病历生成 | 自动书写 | 全科 |
| `mcp_mindray_qiyuan_knowledge` | 迈瑞启元-知识查询 | 指南检索 | 全科 |
| `mcp_mindray_qiyuan_risk` | 迈瑞启元-风险预警 | 重症预警 | ICU/急诊 |

---

## 三、各科室详细Skill规划

### 3.1 内科

```
┌─────────────────────────────────────────────────────────────┐
│                      内科Agent                                │
├─────────────────────────────────────────────────────────────┤
│  患者接诊 → 病历书写 → 诊断建议 → 处方开具 → 随访管理         │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_internal_triage` | 内科分诊 | 原子 | 症状初步判断 | patient + LLM |
| `skill_medical_history` | 病历采集 | 原子 | 询问病史 | LLM |
| `skill_diagnosis` | 诊断建议 | 原子 | AI辅助诊断 | miying_diagnose |
| `skill_prescription` | 处方开具 | 原子 | 药品选择 | weining_prescription |
| `skill_drug_check` | 用药审核 | 原子 | 药物相互作用 | drug_interaction |
| `skill_follow_up` | 随访管理 | 原子 | 复诊提醒 | weining_appointment |
| `skill_internal_consult` | 会诊处理 | 组合 | 多科会诊 | 多个MCP |

**知识库：**
- 内科疾病诊疗指南
- 药物手册
- 鉴别诊断要点

---

### 3.2 外科

```
┌─────────────────────────────────────────────────────────────┐
│                      外科Agent                                │
├─────────────────────────────────────────────────────────────┤
│  术前评估 → 手术准备 → 术中辅助 → 术后管理 → 康复指导         │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_preop评估` | 术前评估 | 原子 | 手术风险评估 | patient + LLM |
| `skill_surgical_booking` | 手术预约 | 原子 | 手术排程 | weining_appointment |
| `skill_anesthesia_check` | 麻醉评估 | 原子 | 麻醉风险 | LLM |
| `skill_intraop_record` | 术中记录 | 原子 | 手术记录 | weining_medical_record |
| `skill_postop_care` | 术后护理 | 原子 | 护理指令 | emr_nursing |
| `skill_wound_assess` | 伤口评估 | 原子 | 愈合判断 | image + LLM |
| `skill_rehabilitation` | 康复指导 | 组合 | 术后康复计划 | LLM |

**知识库：**
- 手术操作规范
- 麻醉指南
- 术后护理常规

---

### 3.3 妇产科

```
┌─────────────────────────────────────────────────────────────┐
│                     妇产科Agent                                │
├─────────────────────────────────────────────────────────────┤
│  孕检管理 → 产程监护 → 分娩支持 → 产后访视 → 妇科诊疗         │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_prenatal` | 孕检管理 | 原子 | 产检记录 | weining_obstetrics |
| `skill_prenatal_risk` | 孕高症筛查 | 原子 | 风险评估 | LLM |
| `skill_labor_monitor` | 产程监护 | 原子 | 宫缩/胎心 | weining_obstetrics |
| `skill_delivery_record` | 分娩记录 | 原子 | 生产记录 | weining_medical_record |
| `skill_postpartum` | 产后访视 | 原子 | 产后检查 | weining_appointment |
| `skill_gyne_diagnosis` | 妇科诊断 | 原子 | 妇科疾病 | miying_diagnose |
| `skill_contraception` | 避孕指导 | 原子 | 避孕建议 | LLM |

**知识库：**
- 孕产妇保健指南
- 分娩操作规范
- 妇科疾病诊疗

---

### 3.4 儿科

```
┌─────────────────────────────────────────────────────────────┐
│                      儿科Agent                                 │
├─────────────────────────────────────────────────────────────┤
│  儿童就诊 → 生长发育评估 → 疫苗接种 → 常见病诊疗 → 健康教育   │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_pediatric_triage` | 儿科分诊 | 原子 | 症状评估 | patient + LLM |
| `skill_growth_assess` | 生长发育评估 | 原子 | 身高/体重/发育 | weining_pediatric |
| `skill_vaccination` | 疫苗接种 | 原子 | 接种记录/提醒 | weining_appointment |
| `skill_pediatric_diagnosis` | 儿科诊断 | 原子 | 儿童常见病 | miying_diagnose |
| `skill_medication_dose` | 剂量计算 | 原子 | 儿童用药剂量 | LLM |
| `skill_parent_education` | 健康教育 | 原子 | 家长指导 | LLM |

**知识库：**
- 儿童生长发育标准
- 疫苗接种指南
- 儿科用药剂量表

---

### 3.5 检验科（试点科室）

```
┌─────────────────────────────────────────────────────────────┐
│                     检验科Agent                                │
├─────────────────────────────────────────────────────────────┤
│  检验开单 → 标本采集 → 结果审核 → 报告解读 → 异常预警         │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_lab_order` | 检验开单 | 原子 | 套餐推荐 | weining_lab_order |
| `skill_specimen_track` | 标本追踪 | 原子 | 状态查询 | weining_lab |
| `skill_lab_result_fetch` | 结果获取 | 原子 | 检验结果 | weining_lab_result |
| `skill_lab_interpret` | 结果解读 | 原子 | AI解读 | LLM |
| `skill_lab_abnormal` | 异常预警 | 原子 | 危急值标记 | LLM |
| `skill_lab_pathology` | 病理分析 | 原子 | 病理AI分析 | miying_pathology |
| `skill_lab_report` | 完整报告 | 组合 | 检验报告 | 多个MCP |
| `skill_lab_trend` | 趋势分析 | 组合 | 历史对比 | weining_lab |

**知识库：**
- 检验项目参考值
- 标本采集指南
- 临床意义速查

---

### 3.6 影像科

```
┌─────────────────────────────────────────────────────────────┐
│                     影像科Agent                                │
├─────────────────────────────────────────────────────────────┤
│  检查预约 → 影像采集 → AI分析 → 报告撰写 → 报告审核           │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_image_book` | 影像预约 | 原子 | 检查排程 | weining_appointment |
| `skill_image_query` | 影像检索 | 原子 | DICOM查询 | pacs_image_query |
| `skill_image_retrieve` | 影像获取 | 原子 | 图像调取 | pacs_image_retrieve |
| `skill_image_ai_analysis` | AI分析 | 原子 | CT/MRI分析 | miying_image |
| `skill_image_qc` | 质控评分 | 原子 | 影像质量 | miying_image |
| `skill_image_report` | 报告撰写 | 原子 | 报告生成 | LLM |
| `skill_image_compare` | 历史对比 | 组合 | 多次影像对比 | pacs + LLM |
| `skill_3d_reconstruct` | 三维重建 | 组合 | 3D建模 | image_processing |

**知识库：**
- 影像解剖图谱
- 病灶影像特征
- 影像报告模板

---

### 3.7 药剂科

```
┌─────────────────────────────────────────────────────────────┐
│                     药剂科Agent                                │
├─────────────────────────────────────────────────────────────┤
│  处方审核 → 配药核对 → 药品管理 → 用药咨询 → 合理用药         │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_prescription_review` | 处方审核 | 原子 | 审核处方 | weining_prescription |
| `skill_drug_interaction` | 药物相互作用 | 原子 | 配伍检查 | drug_interaction |
| `skill_drug_allergy` | 过敏审核 | 原子 | 皮试/过敏 | patient + LLM |
| `skill_dosage_check` | 剂量审核 | 原子 | 超量提醒 | LLM |
| `skill_drug_inventory` | 库存查询 | 原子 | 药品库存 | weining_drug |
| `skill_formulary_check` | 处方集检查 | 原子 | 医保目录 | formulary |
| `skill_drug_info` | 用药咨询 | 原子 | 药品说明 | knowledge_base |
| `skill_adr_report` | 不良反应上报 | 原子 | ADR报告 | weining_adverse |

**知识库：**
- 药品说明书
- 药物相互作用
- 配伍禁忌表
- 医保药品目录

---

### 3.8 护理部

```
┌─────────────────────────────────────────────────────────────┐
│                     护理Agent                                  │
├─────────────────────────────────────────────────────────────┤
│  护理评估 → 护理计划 → 执行记录 → 护理评价 → 健康教育         │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_nursing_assess` | 护理评估 | 原子 | 整体评估 | nursing_scale |
| `skill_nursing_plan` | 护理计划 | 原子 | 计划生成 | LLM |
| `skill_nursing_record` | 护理记录 | 原子 | 记录书写 | emr_nursing |
| `skill_nursing_medication` | 用药护理 | 原子 | 输液/服药 | LLM |
| `skill_wound_care` | 伤口护理 | 原子 | 换药指导 | LLM |
| `skill_discharge_nursing` | 出院护理 | 原子 | 出院指导 | LLM |
| `skill_home_care` | 居家护理 | 组合 | 延续护理 | knowledge_base |

**知识库：**
- 护理操作规范
- 护理评估量表
- 护理安全警示

---

### 3.9 医务科

```
┌─────────────────────────────────────────────────────────────┐
│                     医务科Agent                                │
├─────────────────────────────────────────────────────────────┤
│  医疗质量 → 安全管理 → 投诉处理 → 继续教育 → 统计分析         │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_quality_monitor` | 质量监控 | 原子 | 指标统计 | weining_quality |
| `skill_adverse_event` | 不良事件 | 原子 | 上报/分析 | weining_adverse |
| `skill_complaint` | 投诉处理 | 原子 | 投诉管理 | LLM |
| `skill_medical_dispute` | 纠纷处理 | 原子 | 预案建议 | knowledge_base |
| `skill_continuing_edu` | 继续教育 | 原子 | 培训管理 | knowledge_base |
| `skill_stats_report` | 统计报表 | 组合 | 数据分析 | weining + LLM |

**知识库：**
- 医疗质量管理
- 医保政策
- 医疗纠纷处理

---

### 3.10 财务科

```
┌─────────────────────────────────────────────────────────────┐
│                     财务科Agent                                │
├─────────────────────────────────────────────────────────────┤
│  费用结算 → 发票管理 → 医保核算 → 报表统计 → 经济运营         │
└─────────────────────────────────────────────────────────────┘
```

| Skill ID | 名称 | 类型 | 功能 | 调用MCP |
|-----------|------|------|------|---------|
| `skill_settlement` | 出院结算 | 原子 | 费用结算 | weining_settlement |
| `skill_invoice` | 发票管理 | 原子 | 电子发票 | weining_invoice |
| `skill_insurance` | 医保核算 | 原子 | 医保报销 | weining_billing |
| `skill_cost_analysis` | 成本分析 | 原子 | 科室成本 | LLM |
| `skill_revenue_stats` | 收入统计 | 组合 | 运营报表 | weining |

**知识库：**
- 医保政策
- 收费项目标准
- 财务法规

---

## 四、全科室知识库分类

### 4.1 知识库分类矩阵

| 分类 | 子类 | 涵盖科室 |
|------|------|---------|
| **临床知识** | 疾病诊疗指南 | 内科/外科/妇产科/儿科 |
| **临床知识** | 临床路径 | 全科 |
| **临床知识** | 专家共识 | 全科 |
| **临床知识** | 药物手册 | 内科/药剂科 |
| **医学影像** | 影像解剖图谱 | 影像科 |
| **医学影像** | 病灶影像特征 | 影像科 |
| **医学影像** | 超声/放射诊断 | 影像科 |
| **检验知识** | 检验项目参考值 | 检验科 |
| **检验知识** | 标本采集指南 | 检验科 |
| **检验知识** | 临床意义速查 | 检验科 |
| **护理知识** | 护理操作规范 | 护理部 |
| **护理知识** | 护理评估量表 | 护理部 |
| **护理知识** | 护理安全警示 | 护理部 |
| **药学知识** | 药品说明书 | 药剂科 |
| **药学知识** | 药物相互作用 | 药剂科 |
| **药学知识** | 配伍禁忌 | 药剂科 |
| **药学知识** | 合理用药指南 | 药剂科 |
| **法规政策** | 医疗质量管理 | 医务科 |
| **法规政策** | 医保政策 | 财务科/医务科 |
| **法规政策** | 医疗纠纷处理 | 医务科 |
| **运营管理** | 绩效考核 | 医务科/财务科 |
| **运营管理** | 科室运营 | 全科 |

---

## 五、实施路线图

### 第一阶段：基础能力（1-2周）

| 任务 | 科室 | MCP/Skill |
|------|------|-----------|
| 卫宁患者信息MCP | 全科 | `mcp_weining_patient` |
| 阿里千问MCP | 全科 | `mcp_llm_qianwen` |
| 检验结果MCP | 检验科 | `mcp_weining_lab_result` |
| 检验结果解读Skill | 检验科 | `skill_lab_interpret` |
| 检验指标知识库 | 检验科 | 血/尿/生化 |

### 第二阶段：科室深化（3-4周）

| 任务 | 科室 | MCP/Skill |
|------|------|-----------|
| 病历信息MCP | 内科/外科 | `mcp_weining_medical_record` |
| 处方信息MCP | 内科/药剂科 | `mcp_weining_prescription` |
| 影像DICOM MCP | 影像科 | `mcp_pacs_*` |
| 腾讯觅影MCP | 影像科 | `mcp_tencent_miying_image` |
| 诊断建议Skill | 内科 | `skill_diagnosis` |
| 处方审核Skill | 药剂科 | `skill_prescription_review` |

### 第三阶段：全面上线（5-6周）

| 任务 | 科室 | MCP/Skill |
|------|------|-----------|
| 药品信息MCP | 药剂科 | `mcp_weining_drug` |
| 护理记录MCP | 护理部 | `mcp_emr_nursing` |
| 预约挂号MCP | 全科 | `mcp_weining_appointment` |
| 各科室Agent配置 | 全科 | 岗位Agent绑定 |
| 知识库初始化 | 全科 | 分类数据导入 |

### 第四阶段：高级能力（7-8周）

| 任务 | 科室 | MCP/Skill |
|------|------|-----------|
| 迈瑞启元MCP | ICU | `mcp_mindray_qiyuan_*` |
| 病历生成Skill | 全科 | `skill_note_generation` |
| 风险预警Skill | ICU | `skill_risk_alert` |
| 统计分析 | 医务科/财务科 | `skill_stats_report` |

---

## 六、MCP接口详细规格

### 6.1 卫宁健康MCP集合

```yaml
mcp_weining_patient:
  name: 卫宁患者信息接口
  endpoint: /api/his/patient/{patient_id}
  method: GET
  auth: OAuth2
  params: [patient_id, id_type]

mcp_weining_lab_result:
  name: 卫宁检验结果接口
  endpoint: /api/his/lab/result
  method: GET/POST
  auth: OAuth2
  params: [patient_id, start_date, end_date, lab_type]

mcp_weining_medical_record:
  name: 卫宁病历信息接口
  endpoint: /api/his/medical_record
  method: GET
  auth: OAuth2
  params: [patient_id, record_type, visit_id]

mcp_weining_prescription:
  name: 卫宁处方接口
  endpoint: /api/his/prescription
  method: GET/POST
  auth: OAuth2
  params: [patient_id, prescription_type]

mcp_weining_appointment:
  name: 卫宁预约挂号接口
  endpoint: /api/his/appointment
  method: GET/POST/PUT
  auth: OAuth2
  params: [dept_id, doctor_id, schedule_id]

mcp_weining_drug:
  name: 卫宁药品信息接口
  endpoint: /api/his/drug
  method: GET
  auth: OAuth2
  params: [drug_name, drug_code]

mcp_weining_settlement:
  name: 卫宁结算接口
  endpoint: /api/his/settlement
  method: POST
  auth: OAuth2
  params: [patient_id, visit_id, payment_method]
```

### 6.2 PACS DICOM MCP

```yaml
mcp_pacs_image_query:
  name: PACS影像检索
  protocol: DICOM C-FIND
  endpoint: wado://pacs.server/dicom
  auth: Basic/DICOM

mcp_pacs_image_retrieve:
  name: PACS影像获取
  protocol: DICOM WADO-RS
  endpoint: wado-rs://pacs.server/studies
  auth: Basic/DICOM

mcp_pacs_worklist:
  name: PACS工作列表
  protocol: DICOM MWL
  endpoint: mlwp://pacs.server/worklist
  auth: Basic/DICOM
```

---

## 七、Agent岗位绑定

| 科室 | 岗位 | Agent ID | 专属Skill |
|------|------|----------|-----------|
| 院长办公室 | 院长 | `agent_director` | 决策支持、统计分析 |
| 内科 | 内科主任 | `agent_internal_chief` | 科室管理、诊断审核 |
| 内科 | 内科医师 | `agent_internal_doctor` | 诊断、处方、随访 |
| 外科 | 外科主任 | `agent_surgery_chief` | 手术管理、会诊 |
| 外科 | 外科医师 | `agent_surgery_doctor` | 术前评估、术后管理 |
| 妇产科 | 妇产科主任 | `agent_obgyn_chief` | 孕产管理、手术 |
| 妇产科 | 妇产科医师 | `agent_obgyn_doctor` | 孕检、妇科诊疗 |
| 儿科 | 儿科主任 | `agent_pediatrics_chief` | 科室管理、疑难 |
| 儿科 | 儿科医师 | `agent_pediatrics_doctor` | 儿童诊疗、预防 |
| 检验科 | 检验科主任 | `agent_lab_chief` | 质控管理、审核 |
| 检验科 | 检验师 | `agent_lab_technician` | 检验操作、解读 |
| 影像科 | 影像科主任 | `agent_imaging_chief` | 质控、会诊 |
| 影像科 | 影像技师 | `agent_imaging_tech` | 扫描、质控 |
| 药剂科 | 药剂科主任 | `agent_pharmacy_chief` | 药事管理 |
| 药剂科 | 药剂师 | `agent_pharmacist` | 配药、审核、咨询 |
| 护理部 | 护理部主任 | `agent_nursing_chief` | 护理管理 |
| 护理部 | 护士长 | `agent_head_nurse` | 病房管理 |
| 护理部 | 护士 | `agent_nurse` | 护理执行、记录 |
| 医务科 | 医务科主任 | `agent_medical_affairs` | 质量、纠纷 |
| 财务科 | 会计 | `agent_accountant` | 结算、报表 |

---

*规划版本：V2.0 全科室完整版*  
*待确认后实施*