package main

import (
	"log"
	"multi-agent-platform/internal/model"
	"time"

	"gorm.io/gorm"
)

// seedMCPAndRelations 初始化MCP接口和Agent-MCP关联
func seedMCPAndRelations(db *gorm.DB) {
	log.Println("[Seed] 初始化MCP接口与Agent-MCP关联...")

	mcps := []model.MCPInterface{
		{Name: "HIS门诊系统", Endpoint: "http://his-hospital:8080/api/mcp", Params: model.JSON{"module": "outpatient"}, RateLimit: 1000, Status: "active"},
		{Name: "HIS住院系统", Endpoint: "http://his-hospital:8080/api/mcp", Params: model.JSON{"module": "inpatient"}, RateLimit: 1000, Status: "active"},
		{Name: "LIS检验系统", Endpoint: "http://lis-hospital:8080/api/mcp", Params: model.JSON{"module": "lab"}, RateLimit: 500, Status: "active"},
		{Name: "PACS影像系统", Endpoint: "http://pacs-hospital:8080/api/mcp", Params: model.JSON{"module": "imaging"}, RateLimit: 500, Status: "active"},
		{Name: "RIS报告系统", Endpoint: "http://ris-hospital:8080/api/mcp", Params: model.JSON{"module": "report"}, RateLimit: 300, Status: "active"},
		{Name: "药房管理系统", Endpoint: "http://pharmacy-hospital:8080/api/mcp", Params: model.JSON{"module": "pharmacy"}, RateLimit: 800, Status: "active"},
		{Name: "医保结算系统", Endpoint: "http://insurance-hospital:8080/api/mcp", Params: model.JSON{"module": "insurance"}, RateLimit: 200, Status: "active"},
		{Name: "财务系统", Endpoint: "http://finance-hospital:8080/api/mcp", Params: model.JSON{"module": "finance"}, RateLimit: 200, Status: "active"},
		{Name: "HRP后勤系统", Endpoint: "http://hrp-hospital:8080/api/mcp", Params: model.JSON{"module": "logistics"}, RateLimit: 500, Status: "active"},
		{Name: "CRM患者关系", Endpoint: "http://crm-hospital:8080/api/mcp", Params: model.JSON{"module": "crm"}, RateLimit: 300, Status: "active"},
	}
	for _, m := range mcps {
		db.Create(&m)
	}
	log.Printf("[Seed] 创建 %d 个MCP接口", len(mcps))

	// 获取Agent列表用于关联
	var agents []model.AgentInfo
	db.Find(&agents)

	// Agent-MCP关联
	agentMcps := []model.AgentMCP{}
	for _, a := range agents {
		var mcpIDs []uint
		switch {
		case a.AgentID == "guide_001" || a.AgentID == "triage_001" || a.AgentID == "online_consult_001":
			mcpIDs = []uint{1, 10} // HIS门诊 + CRM
		case a.AgentID == "appointment_001" || a.AgentID == "payment_001":
			mcpIDs = []uint{1, 2, 7, 8} // HIS + 医保 + 财务
		case a.AgentID == "followup_001" || a.AgentID == "health_edu_001" || a.AgentID == "report_query_001":
			mcpIDs = []uint{1, 10} // HIS + CRM
		case a.AgentID == "internal_attending_001" || a.AgentID == "surgery_attending_001" ||
			a.AgentID == "peds_attending_001" || a.AgentID == "derm_attending_001" ||
			a.AgentID == "ophthalmology_attending_001" || a.AgentID == "stomatology_attending_001" ||
			a.AgentID == "tcm_attending_001" || a.AgentID == "er_doctor_001" || a.AgentID == "icu_doctor_001" ||
			a.AgentID == "anesthesiologist_001" || a.AgentID == "internal_chief_001" ||
			a.AgentID == "surgery_chief_001" || a.AgentID == "obgyn_chief_001":
			mcpIDs = []uint{1, 2, 3, 4, 5, 6} // HIS + LIS + PACS + RIS + 药房
		case a.AgentID == "radiologist_001" || a.AgentID == "ultrasound_doc_001" || a.AgentID == "pathologist_001":
			mcpIDs = []uint{4, 5} // PACS + RIS
		case a.AgentID == "lab_doc_001":
			mcpIDs = []uint{3} // LIS
		case a.AgentID == "pharmacist_001":
			mcpIDs = []uint{6, 7} // 药房 + 医保
		case a.AgentID == "ward_nurse_001" || a.AgentID == "head_nurse_001" || a.AgentID == "nurse_director_001":
			mcpIDs = []uint{1, 2, 3, 6} // HIS + LIS + 药房
		case a.AgentID == "billing_insurance_001":
			mcpIDs = []uint{7, 8} // 医保 + 财务
		case a.AgentID == "supply_chain_001" || a.AgentID == "it_support_001":
			mcpIDs = []uint{9} // HRP
		case a.AgentID == "hospital_coordinator_001" || a.AgentID == "director_001" ||
			a.AgentID == "medical_admin_001" || a.AgentID == "opd_manager_001" ||
			a.AgentID == "ipd_manager_001" || a.AgentID == "er_coordinator_001" ||
			a.AgentID == "mdt_coordinator_001" || a.AgentID == "quality_mgr_001" ||
			a.AgentID == "infection_ctrl_001" || a.AgentID == "medical_records_001":
			mcpIDs = []uint{1, 2, 3, 4, 5, 6, 7, 8, 9, 10} // 全量
		default:
			mcpIDs = []uint{1} // 默认HIS
		}

		for _, mcpID := range mcpIDs {
			agentMcps = append(agentMcps, model.AgentMCP{
				AgentID:       a.AgentID,
				MCPID:         mcpID,
				CallPermission: "allowed",
				CallLimit:      1000,
			})
		}
	}

	for _, am := range agentMcps {
		db.Create(&am)
	}
	log.Printf("[Seed] 创建 %d 个Agent-MCP关联", len(agentMcps))
}

// seedKnowledgeBase 初始化知识库
func seedKnowledgeBase(db *gorm.DB) {
	log.Println("[Seed] 初始化知识库...")

	knowledgeItems := []model.KnowledgeBase{
		{Title: "门诊就诊流程", Content: "挂号→分诊→候诊→就诊→缴费→检查/检验→取药→离院", Category: "就诊流程"},
		{Title: "住院流程说明", Content: "入院登记→预缴费用→病房入住→检查检验→治疗手术→出院结算→离院", Category: "就诊流程"},
		{Title: "医保报销政策", Content: "城镇职工医保、城乡居民医保报销比例及异地就医备案流程", Category: "医保政策"},
		{Title: "挂号须知", Content: "预约挂号规则：可提前7天挂号，当日号源有限，现场排队取号", Category: "就诊流程"},
		{Title: "检查注意事项", Content: "空腹检查项目：生化全套、腹部B超等；需要憋尿：泌尿系B超、妇科B超", Category: "检查检验"},
		{Title: "取药流程", Content: "缴费后凭处方到药房取药，中药在西药房，西药在门诊药房", Category: "就诊流程"},
		{Title: "检验报告获取", Content: "常规检验2小时出结果，特殊检验3-5个工作日出结果，可在自助机打印", Category: "检查检验"},
		{Title: "影像报告获取", Content: "X光/CT当天出报告，MRI 24小时出报告，可在线查看或自助机打印", Category: "检查检验"},
		{Title: "住院陪护制度", Content: "每位患者限1名陪护人员，凭陪护证进出病房", Category: "住院须知"},
		{Title: "出院结算流程", Content: "医生开出院小结→护士站确认→住院部结算→打印清单→离院", Category: "就诊流程"},
		{Title: "投诉与建议", Content: "投诉电话：XXXX-XXXXXXXX，院长信箱：hospital@xxx.com", Category: "患者服务"},
		{Title: "急危重症绿色通道", Content: "急诊绿色通道：胸痛、卒中、创伤、危重孕产妇、危重新生儿优先救治", Category: "急诊流程"},
	}
	for _, k := range knowledgeItems {
		db.Create(&k)
	}
	log.Printf("[Seed] 创建 %d 条知识库记录", len(knowledgeItems))
}

// seedCollabData 初始化协作数据
func seedCollabData(db *gorm.DB) {
	log.Println("[Seed] 初始化协作数据...")

	// 协作级别
	var agents []model.AgentInfo
	db.Find(&agents)

	for _, a := range agents {
		var level model.CollabLevel
		result := db.Where("agent_id = ?", a.AgentID).First(&level)
		if result.Error == gorm.ErrRecordNotFound {
			db.Create(&model.CollabLevel{
				AgentID:       a.AgentID,
				CurrentLevel:  "L3",
				AllowedLevels: model.JSON{"0": "L2", "1": "L3", "2": "L4"},
			})
		}
	}
	log.Printf("[Seed] 初始化 %d 个Agent的协作级别", len(agents))

	// 协作任务样例
	tasks := []model.CollabTask{
		{
			TaskID:    "task_001",
			AgentID:   "guide_001",
			UserID:    1,
			Title:     "患者张XX的挂号指引",
			Content:   "患者张XX需要挂内分泌科门诊，请引导其完成挂号流程",
			Status:    "completed",
			CollabLevel: "L2",
			CompletedAt: func() *time.Time { t := time.Now().Add(-1 * time.Hour); return &t }(),
		},
		{
			TaskID:    "task_002",
			AgentID:   "triage_001",
			UserID:    1,
			Title:     "胸痛患者分诊",
			Content:   "患者主诉胸痛伴胸闷，需评估危险等级并分诊",
			Status:    "completed",
			CollabLevel: "L3",
			CompletedAt: func() *time.Time { t := time.Now().Add(-2 * time.Hour); return &t }(),
		},
		{
			TaskID:    "task_003",
			AgentID:   "internal_attending_001",
			UserID:    1,
			Title:     "糖尿病患者门诊诊疗",
			Content:   "患者李XX，血糖升高2年，需要调整降糖方案并完善检查",
			Status:    "in_progress",
			CollabLevel: "L3",
		},
		{
			TaskID:    "task_004",
			AgentID:   "pharmacist_001",
			UserID:    1,
			Title:     "处方审核",
			Content:   "审核心内科处方，检测药物相互作用",
			Status:    "pending",
			CollabLevel: "L2",
		},
		{
			TaskID:    "task_005",
			AgentID:   "hospital_coordinator_001",
			UserID:    1,
			Title:     "跨部门协调-手术安排",
			Content:   "骨科患者王XX需进行髋关节置换手术，协调手术室、麻醉科、血库",
			Status:    "in_progress",
			CollabLevel: "L4",
		},
	}
	for _, t := range tasks {
		db.Create(&t)
	}
	log.Printf("[Seed] 创建 %d 个协作任务", len(tasks))
}

// seedRunLogs 初始化运行日志
func seedRunLogs(db *gorm.DB) {
	log.Println("[Seed] 初始化运行日志...")

	logs := []model.AgentRunLog{
		{AgentID: "guide_001", Action: "login", Detail: "Agent启动并登录系统", Level: "info"},
		{AgentID: "guide_001", Action: "patient_guide", Detail: "引导患者张XX完成挂号", Level: "info"},
		{AgentID: "triage_001", Action: "triage_assessment", Detail: "完成胸痛患者分诊评估，危险等级：II级", Level: "info"},
		{AgentID: "triage_001", Action: "alert_triggered", Detail: "识别危急值：心肌酶谱升高，立即通知急诊医生", Level: "warn"},
		{AgentID: "internal_attending_001", Action: "diagnosis_support", Detail: "提供糖尿病诊疗建议", Level: "info"},
		{AgentID: "pharmacist_001", Action: "prescription_review", Detail: "审核处方，发现药物相互作用：华法林+阿司匹林", Level: "warn"},
		{AgentID: "hospital_coordinator_001", Action: "coordination", Detail: "协调手术室、麻醉科、血库完成术前准备", Level: "info"},
		{AgentID: "radiologist_001", Action: "report_generated", Detail: "生成胸部CT报告，提示右上肺结节", Level: "info"},
		{AgentID: "lab_doc_001", Action: "result_review", Detail: "审核检验报告，血糖危急值：28.5mmol/L", Level: "error"},
	}
	for _, l := range logs {
		db.Create(&l)
	}
	log.Printf("[Seed] 创建 %d 条运行日志", len(logs))
}

func seedSkillsAndRelations(db *gorm.DB) {
	log.Println("[Seed] 初始化医院Skill与Agent-Skill关联...")

	skills := []model.SkillInfo{
		// === 临床诊疗类 ===
		{SkillID: "hk_clin_001", Name: "门诊初诊评估与病史采集", SkillType: "atomic", Config: model.JSON{"category": "临床诊疗类", "desc": "基于主诉与既往史生成结构化病史要点，提示风险点", "phi": "high", "human_review": true}, Status: "active"},
		{SkillID: "hk_clin_002", Name: "智能分诊与就诊优先级评估", SkillType: "atomic", Config: model.JSON{"category": "临床诊疗类", "desc": "根据症状与生命体征给出分级(I~IV)与建议就诊科室", "phi": "high", "human_review": true}, Status: "active"},
		{SkillID: "hk_clin_003", Name: "诊断支持与鉴别诊断提示", SkillType: "atomic", Config: model.JSON{"category": "临床诊疗类", "desc": "基于症状体征与检查结果提示鉴别诊断方向与危险信号", "phi": "high", "human_review": true}, Status: "active"},
		{SkillID: "hk_clin_004", Name: "检查检验医嘱开立建议(CPOE)", SkillType: "atomic", Config: model.JSON{"category": "临床诊疗类", "desc": "根据诊疗路径推荐检查检验组合并校验禁忌", "phi": "high", "human_review": true}, Status: "active"},
		{SkillID: "hk_clin_005", Name: "处方拟定与用药方案建议", SkillType: "atomic", Config: model.JSON{"category": "临床诊疗类", "desc": "输出候选用药方案、剂量与疗程建议，提示相互作用风险", "phi": "high", "human_review": true}, Status: "active"},
		{SkillID: "hk_clin_006", Name: "住院病程记录结构化生成", SkillType: "atomic", Config: model.JSON{"category": "临床诊疗类", "desc": "将医嘱与病情变化整理成SOAP结构化病程记录", "phi": "high", "human_review": true}, Status: "active"},
		{SkillID: "hk_clin_007", Name: "急诊抢救绿色通道协同流程", SkillType: "composite", Config: model.JSON{"category": "临床诊疗类", "desc": "面向急危重症联动分诊、医嘱、危急值与支付流程", "phi": "high", "human_review": true}, Status: "active"},
		{SkillID: "hk_clin_008", Name: "出院小结与随访计划生成", SkillType: "composite", Config: model.JSON{"category": "临床诊疗类", "desc": "汇总住院诊疗过程生成出院小结与随访节点", "phi": "high", "human_review": true}, Status: "active"},
		// === 医技类 ===
		{SkillID: "hk_medtech_001", Name: "检验项目选择与标本要求提示", SkillType: "atomic", Config: model.JSON{"category": "医技类", "desc": "按临床问题推荐检验组合，提示空腹/采血管/送检时限", "phi": "medium"}, Status: "active"},
		{SkillID: "hk_medtech_002", Name: "检验报告解读要点提示", SkillType: "atomic", Config: model.JSON{"category": "医技类", "desc": "对常见检验异常给出解读要点与复查建议", "phi": "medium"}, Status: "active"},
		{SkillID: "hk_medtech_003", Name: "危急值识别与通报闭环流程", SkillType: "composite", Config: model.JSON{"category": "医技类", "desc": "从LIS读取危急值→通知医护→记录回执→超时升级", "phi": "high", "human_review": true}, Status: "active"},
		{SkillID: "hk_medtech_004", Name: "影像检查适应证与禁忌核对", SkillType: "atomic", Config: model.JSON{"category": "医技类", "desc": "核对CT/MRI增强检查禁忌、肾功能与造影剂过敏史", "phi": "high"}, Status: "active"},
		{SkillID: "hk_medtech_005", Name: "影像报告要点提炼与摘要", SkillType: "atomic", Config: model.JSON{"category": "医技类", "desc": "将影像所见提炼为结构化要点便于临床阅读", "phi": "high"}, Status: "active"},
		{SkillID: "hk_medtech_006", Name: "病理送检与固定取材要求", SkillType: "atomic", Config: model.JSON{"category": "医技类", "desc": "提示病理标本固定液比例、标记方式与特殊检查注意点", "phi": "medium"}, Status: "active"},
		// === 护理类 ===
		{SkillID: "hk_nurse_001", Name: "入院护理评估与护理诊断", SkillType: "atomic", Config: model.JSON{"category": "护理类", "desc": "完成入院评估形成护理问题与护理计划草案", "phi": "high"}, Status: "active"},
		{SkillID: "hk_nurse_002", Name: "生命体征记录与异常预警", SkillType: "atomic", Config: model.JSON{"category": "护理类", "desc": "根据体征变化触发预警并提示通知医生", "phi": "high"}, Status: "active"},
		{SkillID: "hk_nurse_003", Name: "护理医嘱执行与三查七对", SkillType: "atomic", Config: model.JSON{"category": "护理类", "desc": "核对患者身份、药物、剂量等生成执行记录", "phi": "high"}, Status: "active"},
		{SkillID: "hk_nurse_004", Name: "跌倒压疮风险评估与干预", SkillType: "atomic", Config: model.JSON{"category": "护理类", "desc": "基于Morse/Braden评分提示风险等级与预防措施", "phi": "medium"}, Status: "active"},
		{SkillID: "hk_nurse_005", Name: "导管伤口护理与并发症预警", SkillType: "atomic", Config: model.JSON{"category": "护理类", "desc": "对PICC/CVC/伤口换药给出要点与感染预警", "phi": "high"}, Status: "active"},
		{SkillID: "hk_nurse_006", Name: "出院护理宣教与随访提醒", SkillType: "composite", Config: model.JSON{"category": "护理类", "desc": "输出患者可理解的出院注意事项与随访提醒", "phi": "medium"}, Status: "active"},
		// === 管理类 ===
		{SkillID: "hk_mgmt_001", Name: "床位管理与入出院协调", SkillType: "atomic", Config: model.JSON{"category": "管理类", "desc": "根据科室床位与护理等级给出入院排队/转科建议", "phi": "medium"}, Status: "active"},
		{SkillID: "hk_mgmt_002", Name: "门诊号源与排班管理", SkillType: "composite", Config: model.JSON{"category": "管理类", "desc": "根据排班与号源余量提出加号/停诊/分流建议", "phi": "low"}, Status: "active"},
		{SkillID: "hk_mgmt_003", Name: "手术排程与术前准备协同", SkillType: "composite", Config: model.JSON{"category": "管理类", "desc": "联动排台、麻醉评估、术前检查与物资耗材", "phi": "high"}, Status: "active"},
		{SkillID: "hk_mgmt_004", Name: "MDT多学科会诊组织与纪要", SkillType: "composite", Config: model.JSON{"category": "管理类", "desc": "收集各学科意见生成会诊纪要与随访计划", "phi": "high"}, Status: "active"},
		{SkillID: "hk_mgmt_005", Name: "医疗质量指标监测与整改", SkillType: "composite", Config: model.JSON{"category": "管理类", "desc": "监测病历及时性/抗菌药物使用等指标生成整改任务", "phi": "medium"}, Status: "active"},
		{SkillID: "hk_mgmt_006", Name: "院感事件监测与应急处置", SkillType: "composite", Config: model.JSON{"category": "管理类", "desc": "对疑似聚集性感染进行分级、隔离建议与上报", "phi": "high"}, Status: "active"},
		// === 患者服务类 ===
		{SkillID: "hk_srv_001", Name: "导诊咨询与院内导航", SkillType: "atomic", Config: model.JSON{"category": "患者服务类", "desc": "根据科室/检查地点提供动线与候诊提示", "phi": "low"}, Status: "active"},
		{SkillID: "hk_srv_002", Name: "挂号预约改期退号办理", SkillType: "atomic", Config: model.JSON{"category": "患者服务类", "desc": "查询号源、完成预约、改期或退号", "phi": "medium"}, Status: "active"},
		{SkillID: "hk_srv_003", Name: "互联网问诊接诊与资料收集", SkillType: "atomic", Config: model.JSON{"category": "患者服务类", "desc": "引导患者补齐主诉与既往史形成问诊摘要", "phi": "high"}, Status: "active"},
		{SkillID: "hk_srv_004", Name: "费用查询缴费与发票指引", SkillType: "atomic", Config: model.JSON{"category": "患者服务类", "desc": "查询待缴费用并提供医保/自费提示", "phi": "high"}, Status: "active"},
		{SkillID: "hk_srv_005", Name: "报告查询与结果通俗解读", SkillType: "atomic", Config: model.JSON{"category": "患者服务类", "desc": "将检验影像报告转为通俗说明", "phi": "high"}, Status: "active"},
		{SkillID: "hk_srv_006", Name: "随访脚本生成与问题收集", SkillType: "atomic", Config: model.JSON{"category": "患者服务类", "desc": "针对疾病/手术类型生成随访话术与问题清单", "phi": "medium"}, Status: "active"},
		// === 药学类 ===
		{SkillID: "hk_pharm_001", Name: "处方审核(剂量/适应证/禁忌)", SkillType: "atomic", Config: model.JSON{"category": "药学类", "desc": "审核适应证、剂量、给药途径与高警示药品", "phi": "high"}, Status: "active"},
		{SkillID: "hk_pharm_002", Name: "药物相互作用与配伍禁忌", SkillType: "atomic", Config: model.JSON{"category": "药学类", "desc": "对合并用药进行相互作用分级提示", "phi": "high"}, Status: "active"},
		{SkillID: "hk_pharm_003", Name: "抗菌药物分级管理与监测", SkillType: "composite", Config: model.JSON{"category": "药学类", "desc": "结合权限与适应证对抗菌药物使用进行提醒", "phi": "high"}, Status: "active"},
		{SkillID: "hk_pharm_004", Name: "用药重整(入院/出院)", SkillType: "atomic", Config: model.JSON{"category": "药学类", "desc": "核对院外长期用药与院内医嘱识别停药/重复风险", "phi": "high"}, Status: "active"},
		// === IT系统类 ===
		{SkillID: "hk_it_002", Name: "MCP调用编排与重试", SkillType: "composite", Config: model.JSON{"category": "IT系统类", "desc": "对跨系统调用进行顺序编排、重试与超时降级", "timeout_sec": 20}, Status: "active"},
		{SkillID: "hk_it_003", Name: "患者隐私脱敏与访问审计", SkillType: "atomic", Config: model.JSON{"category": "IT系统类", "desc": "对身份证号/手机号等进行脱敏并输出审计字段"}, Status: "active"},
		{SkillID: "hk_it_004", Name: "运营数据汇总与BI报表", SkillType: "composite", Config: model.JSON{"category": "IT系统类", "desc": "汇总门急诊量/住院床日/药占比等指标生成报表", "phi": "low"}, Status: "active"},
	}
	for _, s := range skills {
		db.Create(&s)
	}
	log.Printf("[Seed] 创建 %d 个Skill", len(skills))

	// Agent-Skill关联
	agentSkills := []model.AgentSkill{
		// Coordinators
		{AgentID: "director_001", SkillID: "hk_mgmt_005"}, {AgentID: "director_001", SkillID: "hk_mgmt_006"}, {AgentID: "director_001", SkillID: "hk_it_004"},
		{AgentID: "hospital_coordinator_001", SkillID: "hk_mgmt_001"}, {AgentID: "hospital_coordinator_001", SkillID: "hk_mgmt_002"}, {AgentID: "hospital_coordinator_001", SkillID: "hk_mgmt_004"}, {AgentID: "hospital_coordinator_001", SkillID: "hk_it_002"},
		{AgentID: "medical_admin_001", SkillID: "hk_mgmt_003"}, {AgentID: "medical_admin_001", SkillID: "hk_mgmt_005"}, {AgentID: "medical_admin_001", SkillID: "hk_clin_006"}, {AgentID: "medical_admin_001", SkillID: "hk_it_003"},
		{AgentID: "nurse_director_001", SkillID: "hk_nurse_001"}, {AgentID: "nurse_director_001", SkillID: "hk_nurse_002"}, {AgentID: "nurse_director_001", SkillID: "hk_nurse_003"}, {AgentID: "nurse_director_001", SkillID: "hk_nurse_004"}, {AgentID: "nurse_director_001", SkillID: "hk_nurse_005"}, {AgentID: "nurse_director_001", SkillID: "hk_nurse_006"}, {AgentID: "nurse_director_001", SkillID: "hk_mgmt_006"},
		{AgentID: "opd_manager_001", SkillID: "hk_mgmt_002"}, {AgentID: "opd_manager_001", SkillID: "hk_srv_002"}, {AgentID: "opd_manager_001", SkillID: "hk_srv_004"},
		{AgentID: "ipd_manager_001", SkillID: "hk_mgmt_001"}, {AgentID: "ipd_manager_001", SkillID: "hk_clin_008"}, {AgentID: "ipd_manager_001", SkillID: "hk_nurse_006"},
		{AgentID: "internal_chief_001", SkillID: "hk_clin_003"}, {AgentID: "internal_chief_001", SkillID: "hk_clin_004"}, {AgentID: "internal_chief_001", SkillID: "hk_medtech_002"}, {AgentID: "internal_chief_001", SkillID: "hk_pharm_003"},
		{AgentID: "surgery_chief_001", SkillID: "hk_mgmt_003"}, {AgentID: "surgery_chief_001", SkillID: "hk_clin_004"}, {AgentID: "surgery_chief_001", SkillID: "hk_medtech_004"}, {AgentID: "surgery_chief_001", SkillID: "hk_pharm_001"},
		{AgentID: "obgyn_chief_001", SkillID: "hk_clin_003"}, {AgentID: "obgyn_chief_001", SkillID: "hk_clin_004"}, {AgentID: "obgyn_chief_001", SkillID: "hk_nurse_001"}, {AgentID: "obgyn_chief_001", SkillID: "hk_clin_008"},
		{AgentID: "er_coordinator_001", SkillID: "hk_clin_002"}, {AgentID: "er_coordinator_001", SkillID: "hk_clin_007"}, {AgentID: "er_coordinator_001", SkillID: "hk_medtech_003"}, {AgentID: "er_coordinator_001", SkillID: "hk_nurse_002"},
		{AgentID: "head_nurse_001", SkillID: "hk_nurse_001"}, {AgentID: "head_nurse_001", SkillID: "hk_nurse_002"}, {AgentID: "head_nurse_001", SkillID: "hk_nurse_003"}, {AgentID: "head_nurse_001", SkillID: "hk_nurse_004"}, {AgentID: "head_nurse_001", SkillID: "hk_nurse_005"}, {AgentID: "head_nurse_001", SkillID: "hk_nurse_006"}, {AgentID: "head_nurse_001", SkillID: "hk_mgmt_001"},
		{AgentID: "mdt_coordinator_001", SkillID: "hk_mgmt_004"}, {AgentID: "mdt_coordinator_001", SkillID: "hk_clin_003"}, {AgentID: "mdt_coordinator_001", SkillID: "hk_medtech_005"}, {AgentID: "mdt_coordinator_001", SkillID: "hk_it_002"},
		// Patient-facing
		{AgentID: "guide_001", SkillID: "hk_srv_001"}, {AgentID: "guide_001", SkillID: "hk_srv_002"}, {AgentID: "guide_001", SkillID: "hk_srv_004"},
		{AgentID: "triage_001", SkillID: "hk_clin_002"}, {AgentID: "triage_001", SkillID: "hk_srv_001"}, {AgentID: "triage_001", SkillID: "hk_nurse_002"},
		{AgentID: "online_consult_001", SkillID: "hk_srv_003"}, {AgentID: "online_consult_001", SkillID: "hk_clin_001"}, {AgentID: "online_consult_001", SkillID: "hk_clin_003"},
		{AgentID: "appointment_001", SkillID: "hk_srv_002"}, {AgentID: "appointment_001", SkillID: "hk_mgmt_002"},
		{AgentID: "followup_001", SkillID: "hk_srv_006"}, {AgentID: "followup_001", SkillID: "hk_clin_008"}, {AgentID: "followup_001", SkillID: "hk_pharm_004"}, {AgentID: "followup_001", SkillID: "hk_nurse_006"},
		{AgentID: "health_edu_001", SkillID: "hk_srv_005"}, {AgentID: "health_edu_001", SkillID: "hk_nurse_006"},
		{AgentID: "payment_001", SkillID: "hk_srv_004"}, {AgentID: "payment_001", SkillID: "hk_it_003"},
		{AgentID: "report_query_001", SkillID: "hk_srv_005"}, {AgentID: "report_query_001", SkillID: "hk_medtech_002"}, {AgentID: "report_query_001", SkillID: "hk_medtech_005"},
		// Clinical
		{AgentID: "internal_attending_001", SkillID: "hk_clin_001"}, {AgentID: "internal_attending_001", SkillID: "hk_clin_003"}, {AgentID: "internal_attending_001", SkillID: "hk_clin_004"}, {AgentID: "internal_attending_001", SkillID: "hk_clin_005"}, {AgentID: "internal_attending_001", SkillID: "hk_clin_006"}, {AgentID: "internal_attending_001", SkillID: "hk_clin_008"},
		{AgentID: "surgery_attending_001", SkillID: "hk_clin_001"}, {AgentID: "surgery_attending_001", SkillID: "hk_clin_004"}, {AgentID: "surgery_attending_001", SkillID: "hk_clin_005"}, {AgentID: "surgery_attending_001", SkillID: "hk_clin_006"}, {AgentID: "surgery_attending_001", SkillID: "hk_mgmt_003"},
		{AgentID: "peds_attending_001", SkillID: "hk_clin_001"}, {AgentID: "peds_attending_001", SkillID: "hk_clin_003"}, {AgentID: "peds_attending_001", SkillID: "hk_clin_005"}, {AgentID: "peds_attending_001", SkillID: "hk_clin_006"},
		{AgentID: "derm_attending_001", SkillID: "hk_clin_001"}, {AgentID: "derm_attending_001", SkillID: "hk_clin_003"}, {AgentID: "derm_attending_001", SkillID: "hk_clin_006"},
		{AgentID: "ophthalmology_attending_001", SkillID: "hk_clin_001"}, {AgentID: "ophthalmology_attending_001", SkillID: "hk_clin_004"}, {AgentID: "ophthalmology_attending_001", SkillID: "hk_medtech_004"}, {AgentID: "ophthalmology_attending_001", SkillID: "hk_clin_006"},
		{AgentID: "stomatology_attending_001", SkillID: "hk_clin_001"}, {AgentID: "stomatology_attending_001", SkillID: "hk_clin_006"}, {AgentID: "stomatology_attending_001", SkillID: "hk_nurse_005"},
		{AgentID: "tcm_attending_001", SkillID: "hk_clin_001"}, {AgentID: "tcm_attending_001", SkillID: "hk_clin_003"}, {AgentID: "tcm_attending_001", SkillID: "hk_clin_006"},
		{AgentID: "er_doctor_001", SkillID: "hk_clin_002"}, {AgentID: "er_doctor_001", SkillID: "hk_clin_004"}, {AgentID: "er_doctor_001", SkillID: "hk_clin_005"}, {AgentID: "er_doctor_001", SkillID: "hk_clin_007"}, {AgentID: "er_doctor_001", SkillID: "hk_nurse_002"},
		{AgentID: "icu_doctor_001", SkillID: "hk_clin_006"}, {AgentID: "icu_doctor_001", SkillID: "hk_clin_005"}, {AgentID: "icu_doctor_001", SkillID: "hk_medtech_003"}, {AgentID: "icu_doctor_001", SkillID: "hk_pharm_003"},
		{AgentID: "anesthesiologist_001", SkillID: "hk_mgmt_003"}, {AgentID: "anesthesiologist_001", SkillID: "hk_medtech_004"}, {AgentID: "anesthesiologist_001", SkillID: "hk_pharm_001"},
		// MedTech
		{AgentID: "radiologist_001", SkillID: "hk_medtech_004"}, {AgentID: "radiologist_001", SkillID: "hk_medtech_005"}, {AgentID: "radiologist_001", SkillID: "hk_it_003"},
		{AgentID: "ultrasound_doc_001", SkillID: "hk_medtech_004"}, {AgentID: "ultrasound_doc_001", SkillID: "hk_medtech_005"},
		{AgentID: "lab_doc_001", SkillID: "hk_medtech_001"}, {AgentID: "lab_doc_001", SkillID: "hk_medtech_002"}, {AgentID: "lab_doc_001", SkillID: "hk_medtech_003"},
		{AgentID: "pathologist_001", SkillID: "hk_medtech_006"}, {AgentID: "pathologist_001", SkillID: "hk_it_003"},
		// Support
		{AgentID: "pharmacist_001", SkillID: "hk_pharm_001"}, {AgentID: "pharmacist_001", SkillID: "hk_pharm_002"}, {AgentID: "pharmacist_001", SkillID: "hk_pharm_003"}, {AgentID: "pharmacist_001", SkillID: "hk_pharm_004"}, {AgentID: "pharmacist_001", SkillID: "hk_clin_005"},
		{AgentID: "ward_nurse_001", SkillID: "hk_nurse_001"}, {AgentID: "ward_nurse_001", SkillID: "hk_nurse_002"}, {AgentID: "ward_nurse_001", SkillID: "hk_nurse_003"}, {AgentID: "ward_nurse_001", SkillID: "hk_nurse_004"}, {AgentID: "ward_nurse_001", SkillID: "hk_nurse_005"}, {AgentID: "ward_nurse_001", SkillID: "hk_nurse_006"},
		{AgentID: "infection_ctrl_001", SkillID: "hk_mgmt_006"}, {AgentID: "infection_ctrl_001", SkillID: "hk_medtech_001"}, {AgentID: "infection_ctrl_001", SkillID: "hk_it_003"},
		{AgentID: "quality_mgr_001", SkillID: "hk_mgmt_005"}, {AgentID: "quality_mgr_001", SkillID: "hk_it_004"}, {AgentID: "quality_mgr_001", SkillID: "hk_it_003"},
		{AgentID: "medical_records_001", SkillID: "hk_clin_006"}, {AgentID: "medical_records_001", SkillID: "hk_clin_008"}, {AgentID: "medical_records_001", SkillID: "hk_mgmt_005"},
		{AgentID: "billing_insurance_001", SkillID: "hk_srv_004"}, {AgentID: "billing_insurance_001", SkillID: "hk_it_003"},
		{AgentID: "it_support_001", SkillID: "hk_it_002"}, {AgentID: "it_support_001", SkillID: "hk_it_003"}, {AgentID: "it_support_001", SkillID: "hk_it_004"},
		{AgentID: "supply_chain_001", SkillID: "hk_mgmt_001"}, {AgentID: "supply_chain_001", SkillID: "hk_mgmt_003"},
	}
	for _, as := range agentSkills {
		as.AuthStatus = "authorized"
		db.Create(&as)
	}
	log.Printf("[Seed] 创建 %d 个Agent-Skill关联", len(agentSkills))
}
