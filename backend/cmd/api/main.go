package main

import (
	"log"
	"multi-agent-platform/config"
	"multi-agent-platform/internal/database"
	"multi-agent-platform/internal/handler"
	"multi-agent-platform/internal/llm"
	"multi-agent-platform/internal/middleware"
	"multi-agent-platform/internal/model"
	"multi-agent-platform/internal/redis"
	"multi-agent-platform/internal/websocket"
	"strconv"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func main() {
	cfg := config.Load()
	db, err := database.Init(&cfg.Database)
	if err != nil {
		log.Fatalf("\u6570\u636e\u5e93\u8fde\u63a5\u5931\u8d25: %v", err)
	}
	if err := database.Migrate(db); err != nil {
		log.Fatalf("\u6570\u636e\u5e93\u8fc1\u79fb\u5931\u8d25: %v", err)
	}
	seedData(db)

	// \u521d\u59cb\u5316\u7cfb\u7edf\u914d\u7f6e\u8868
	db.AutoMigrate(&model.SystemConfig{})
	db.AutoMigrate(&model.LoginLog{})

	// 员工-Agent实例化模型
	db.AutoMigrate(&model.UserAgent{})
	db.AutoMigrate(&model.UserWorkspace{})
	db.AutoMigrate(&model.UserMemory{})
	db.AutoMigrate(&model.UserChatHistory{})

	// \u521d\u59cb\u5316LLM\u5ba2\u6237\u7aef
	llmClient := llm.NewClient(cfg.LLM.APIKey, cfg.LLM.BaseURL, cfg.LLM.Model, cfg.LLM.Temperature, cfg.LLM.MaxTokens)
	loadLLMConfigFromDB(db, llmClient)
	if llmClient.IsConfigured() {
		log.Printf("[LLM] \u5927\u6a21\u578b\u5df2\u914d\u7f6e: %s", llmClient.GetModel())
	} else {
		log.Println("[LLM] \u5927\u6a21\u578b\u672a\u914d\u7f6e \u2014 \u8bf7\u901a\u8fc7\u73af\u5883\u53d8\u91cf LLM_API_KEY \u6216\u7cfb\u7edf\u8bbe\u7f6e\u9875\u9762\u914d\u7f6e")
	}

	wsManager := websocket.NewManager()
	go wsManager.Run()

	// 启动后定期清理（可选）
	go func() {
		// Redis健康检查等后台任务可在此处实现
	}()

	// 优雅关闭时关闭Redis
	defer func() {
		if err := redis.Close(); err != nil {
			log.Printf("Redis close error: %v", err)
		}
	}()

	if cfg.Server.Mode == "production" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.Default()
	r.Use(middleware.CORS())

	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok", "service": "multi-agent-platform"})
	})
	r.GET("/ws", func(c *gin.Context) {
		websocket.ServeWS(wsManager, c.Writer, c.Request)
	})

	// 患者公开API（不需要认证）- 直接在根路由注册避免冲突
	patientHandlerNoAuth := handler.NewPatientHandler(db, cfg.JWT.Secret, llmClient)
	r.POST("/api/v1/patient/send-code", patientHandlerNoAuth.SendSMSCode)
	r.POST("/api/v1/patient/login", patientHandlerNoAuth.PatientLogin)
	r.POST("/api/v1/patient/register", patientHandlerNoAuth.PatientRegister)

	// 需要认证的API
	api := r.Group("/api/v1")
	api.Use(middleware.AuthMiddleware(cfg.JWT.Secret))

	handler.NewAuthHandler(db, cfg.JWT.Secret).RegisterRoutes(api)
	handler.NewLoginLogHandler(db).RegisterRoutes(api)
	handler.NewUserHandler(db).RegisterRoutes(api)
	handler.NewAgentHandler(db).RegisterRoutes(api)
	handler.NewOrgHandler(db).RegisterRoutes(api)
	handler.NewCollabHandler(db, llmClient).RegisterRoutes(api)
	handler.NewPublicHandler(db).RegisterRoutes(api)
	handler.NewSkillHandler(db).RegisterRoutes(api)
	handler.NewMonitorHandler(db).RegisterRoutes(api)
	handler.NewSettingsHandler(db, llmClient).RegisterRoutes(api)
	handler.NewUserAgentHandler(db).RegisterRoutes(api)
	handler.NewMCPHandler(db).RegisterRoutes(api)

	// 患者系统（需要认证的接口）
	patientHandler := handler.NewPatientHandler(db, cfg.JWT.Secret, llmClient)
	patientHandler.RegisterRoutes(api)
	patientHandler.RegisterAdminRoutes(api)

	// 注意：患者登录/注册/发送验证码已在公开路由中注册

	// 患者数据库迁移
	db.AutoMigrate(&model.PatientUser{})
	db.AutoMigrate(&model.PatientAgent{})
	db.AutoMigrate(&model.PatientChatHistory{})
	db.AutoMigrate(&model.PatientMemory{})
	db.AutoMigrate(&model.SMSCode{})

	port := cfg.Server.Port
	log.Printf("\u4f01\u4e1a\u591aAgent\u534f\u540c\u5e73\u53f0 API \u542f\u52a8\u5728\u7aef\u53e3 %s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("\u670d\u52a1\u542f\u52a8\u5931\u8d25: %v", err)
	}
}

func seedData(db *gorm.DB) {
	var count int64
	db.Model(&model.SysUser{}).Count(&count)
	if count > 0 {
		return
	}
	log.Println("初始化华康医院模拟数据...")

	// ==================== 管理员账号 ====================
	hashed, _ := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
	adminUser := model.SysUser{Username: "admin", Password: string(hashed), Phone: "13800000001", RealName: "系统管理员", Role: "admin", Status: "active"}
	db.Create(&adminUser)

	// ==================== 管理员专属系统监控Agent ====================
	// 创建系统监控Agent模板（如果不存在）
	var monitorAgent model.AgentInfo
	if err := db.Where("agent_id = ?", "system_monitor_001").First(&monitorAgent).Error; err != nil {
		db.Create(&model.AgentInfo{
			AgentID:      "system_monitor_001",
			Name:         "系统监控管理Agent",
			AgentType:    "coordinator",
			Description:  "系统超级管理员Agent，负责全局监控、任务调度、异常预警与跨Agent协调",
			Status:       "active",
		})
		// 创建Agent四大组件
		db.Create(&model.AgentWorkspace{AgentID: "system_monitor_001", TaskData: model.JSON{}, FileData: model.JSON{}, ProcessData: model.JSON{}})
		db.Create(&model.AgentMemory{AgentID: "system_monitor_001", MemoryType: "long_term", Content: "系统监控Agent，负责全局监控、任务调度、异常预警与跨Agent协调", Metadata: model.JSON{}})
		db.Create(&model.AgentIdentity{AgentID: "system_monitor_001", Permissions: model.JSON{"read": true, "write": true, "admin": true}, AccessScope: model.JSON{"scope": "global"}, SecurityPolicy: model.JSON{"pii_mask": true, "audit": true}})
		db.Create(&model.AgentOS{AgentID: "system_monitor_001", RunStatus: "running", ToolList: model.JSON{}, ExecutionLog: model.JSON{}})
	}

	// 为admin用户创建专属Agent实例
	db.Create(&model.UserAgent{
		UserID:          adminUser.ID,
		AgentTemplateID: "system_monitor_001",
		Name:            "系统管理员的系统监控Agent",
		Status:          "active",
	})

	// 为admin用户创建工作空间
	db.Create(&model.UserWorkspace{
		UserID:      adminUser.ID,
		TaskData:    model.JSON{},
		FileData:    model.JSON{},
		ProcessData: model.JSON{},
	})

	// 为admin用户创建系统监控记忆
	db.Create(&model.UserMemory{
		UserID:     adminUser.ID,
		MemoryType: "system_config",
		Content:    "系统监控Agent初始化完成，拥有全局监控权限，可查看所有Agent运行状态、任务调度、异常预警和跨Agent协调。",
		Metadata:   model.JSON{},
	})

	// 为admin用户创建欢迎记忆
	db.Create(&model.UserMemory{
		UserID:     adminUser.ID,
		MemoryType: "welcome",
		Content:    "欢迎使用医院多智能体管理平台！您是系统管理员，拥有系统监控Agent，可全局监控所有Agent运行状态、发起跨部门协调、处理异常预警。",
		Metadata:   model.JSON{},
	})

	// ==================== 组织架构（华康综合性民营医院） ====================
	hospital := model.SysOrg{Name: "华康综合医院", SortOrder: 1}
	db.Create(&hospital)
	hID := hospital.ID

	// 二级部门
	depts := []struct {
		Name  string
		Order int
	}{
		{"院长办公室", 10}, {"医务部", 20}, {"护理部", 30}, {"门急诊管理中心", 40},
		{"住院管理中心", 50}, {"手术麻醉中心", 60}, {"医技医辅中心", 70},
		{"药学部", 80}, {"行政管理部", 90}, {"财务医保部", 100},
		{"后勤保障部", 110}, {"信息中心", 120},
	}
	deptIDs := make(map[string]uint)
	for _, d := range depts {
		org := model.SysOrg{Name: d.Name, ParentID: &hID, SortOrder: d.Order}
		db.Create(&org)
		deptIDs[d.Name] = org.ID
	}

	// 三级科室
	subDepts := []struct {
		Parent string
		Name   string
		Order  int
	}{
		// 院长办公室
		{"院长办公室", "院长/副院长办公室", 1},
		{"院长办公室", "院务综合事务组", 2},
		// 医务部
		{"医务部", "医疗质量管理科", 1},
		{"医务部", "病案管理科", 2},
		{"医务部", "医院感染管理科", 3},
		{"医务部", "医患关系与投诉管理组", 4},
		// 护理部
		{"护理部", "护理质控科", 1},
		{"护理部", "护理培训与排班组", 2},
		// 门急诊管理中心
		{"门急诊管理中心", "导诊分诊台", 1},
		{"门急诊管理中心", "内科门诊", 2},
		{"门急诊管理中心", "外科门诊", 3},
		{"门急诊管理中心", "妇产科门诊", 4},
		{"门急诊管理中心", "儿科门诊", 5},
		{"门急诊管理中心", "皮肤科门诊", 6},
		{"门急诊管理中心", "眼科门诊", 7},
		{"门急诊管理中心", "口腔科门诊", 8},
		{"门急诊管理中心", "中医科门诊", 9},
		{"门急诊管理中心", "互联网医疗中心", 10},
		// 住院管理中心
		{"住院管理中心", "内科一病区", 1},
		{"住院管理中心", "外科一病区", 2},
		{"住院管理中心", "妇产科病区", 3},
		{"住院管理中心", "儿科病区", 4},
		{"住院管理中心", "重症医学科(ICU)", 5},
		{"住院管理中心", "康复医学科病区", 6},
		// 手术麻醉中心
		{"手术麻醉中心", "手术室", 1},
		{"手术麻醉中心", "麻醉科", 2},
		// 医技医辅中心
		{"医技医辅中心", "医学影像科", 1},
		{"医技医辅中心", "检验科", 2},
		{"医技医辅中心", "超声医学科", 3},
		{"医技医辅中心", "心电图室", 4},
		{"医技医辅中心", "病理科", 5},
		// 药学部
		{"药学部", "门诊药房", 1},
		{"药学部", "住院药房", 2},
		{"药学部", "药库与采购验收", 3},
		// 行政管理部
		{"行政管理部", "人力资源科", 1},
		{"行政管理部", "运营管理与客户服务中心", 2},
		{"行政管理部", "医疗安全与合规办公室", 3},
		// 财务医保部
		{"财务医保部", "收费结算处", 1},
		{"财务医保部", "医保管理办公室", 2},
		{"财务医保部", "物价与成本管理组", 3},
		// 后勤保障部
		{"后勤保障部", "设备科", 1},
		{"后勤保障部", "采购供应与仓储", 2},
		{"后勤保障部", "物业保洁与环境管理", 3},
		{"后勤保障部", "安保消防", 4},
		{"后勤保障部", "食堂与营养支持", 5},
		// 信息中心
		{"信息中心", "系统运维组", 1},
		{"信息中心", "数据集成与接口组", 2},
		{"信息中心", "网络与安全组", 3},
	}
	subDeptIDs := make(map[string]uint)
	for _, s := range subDepts {
		parentID := deptIDs[s.Parent]
		org := model.SysOrg{Name: s.Name, ParentID: &parentID, SortOrder: s.Order}
		db.Create(&org)
		subDeptIDs[s.Name] = org.ID
	}

	// ==================== 岗位与Agent ====================
	type agentSeed struct {
		AgentID   string
		Name      string
		Desc      string
		Type      string // coordinator or professional
		PostName  string
		DeptName  string // 三级科室名称 or 二级部门名称
		IsSubDept bool   // true=三级科室，false=二级部门
	}

	agents := []agentSeed{
		// === 管理层（coordinator） ===
		{"director_001", "院长Agent", "负责医院经营与医疗安全的最高决策", "coordinator", "院长", "院长/副院长办公室", true},
		{"hospital_coordinator_001", "全院协同总协调Agent", "跨部门协同调度：门诊-医技-药学-医保-住院-后勤-信息", "coordinator", "全院协同总协调", "院长办公室", false},
		{"medical_admin_001", "医务部主任Agent", "负责医疗制度落地、医疗质量与安全管理", "coordinator", "医务部主任", "医务部", false},
		{"nurse_director_001", "护理部主任Agent", "负责护理管理、护理质控与排班资源协调", "coordinator", "护理部主任", "护理部", false},
		{"opd_manager_001", "门急诊主任Agent", "负责门急诊服务质量、流程效率与患者体验", "coordinator", "门急诊主任", "门急诊管理中心", false},
		{"ipd_manager_001", "住院部主任Agent", "负责入院床位、围手术期协同、出院管理", "coordinator", "住院部主任", "住院管理中心", false},
		{"internal_chief_001", "内科主任Agent", "负责内科疑难病例把关、诊疗规范与MDT发起", "coordinator", "内科主任医师", "内科门诊", true},
		{"surgery_chief_001", "外科主任Agent", "负责外科手术指征把关、手术方案审核与风险控制", "coordinator", "外科主任医师", "外科门诊", true},
		{"obgyn_chief_001", "妇产科主任Agent", "负责妇产科诊疗规范与危重孕产妇管理", "coordinator", "妇产科主任医师", "妇产科门诊", true},
		{"er_coordinator_001", "急诊协同调度Agent", "急诊全流程调度：分诊分级-绿色通道-危急值闭环", "coordinator", "急诊协调员", "门急诊管理中心", false},
		{"head_nurse_001", "护士长Agent", "病区护理管理与质控、护理人力调配", "coordinator", "护士长", "护理质控科", true},
		{"mdt_coordinator_001", "MDT会诊协调Agent", "组织多学科会诊、收集资料、记录结论并下发执行", "coordinator", "MDT协调员", "医疗安全与合规办公室", true},

		// === 面向患者的Agent（professional） ===
		{"guide_001", "导诊Agent", "面向患者：院内导航、就诊流程说明、科室推荐", "professional", "导诊专员", "导诊分诊台", true},
		{"triage_001", "分诊Agent", "面向患者：根据主诉与危险信号分诊分级", "professional", "分诊护士", "导诊分诊台", true},
		{"online_consult_001", "在线问诊Agent", "面向患者：互联网问诊初筛、健康建议", "professional", "在线问诊医生", "互联网医疗中心", true},
		{"appointment_001", "预约挂号Agent", "面向患者：预约挂号、改期退号、排班查询", "professional", "预约客服", "运营管理与客户服务中心", true},
		{"followup_001", "随访Agent", "面向患者：出院/门诊后随访、用药依从性监测", "professional", "随访专员", "运营管理与客户服务中心", true},
		{"health_edu_001", "健康宣教Agent", "面向患者：按病种提供健康宣教、生活方式建议", "professional", "健康管理师", "运营管理与客户服务中心", true},
		{"payment_001", "缴费医保助手Agent", "面向患者：费用说明、医保政策、线上缴费指引", "professional", "缴费与医保客服", "收费结算处", true},
		{"report_query_001", "报告解读助手Agent", "面向患者：检查/检验报告查询与通俗解读", "professional", "报告解读沟通专员", "运营管理与客户服务中心", true},

		// === 临床科室Agent（professional） ===
		{"internal_attending_001", "内科主治医师Agent", "门诊常见病诊疗、开立检查检验、处方与病历书写", "professional", "内科主治医师", "内科门诊", true},
		{"surgery_attending_001", "外科主治医师Agent", "外科门诊评估、术前检查、手术记录与术后管理", "professional", "外科主治医师", "外科门诊", true},
		{"peds_attending_001", "儿科主治医师Agent", "儿科常见病诊疗与用药剂量安全把关", "professional", "儿科主治医师", "儿科门诊", true},
		{"derm_attending_001", "皮肤科主治医师Agent", "皮肤常见病、过敏性疾病评估与用药", "professional", "皮肤科主治医师", "皮肤科门诊", true},
		{"ophthalmology_attending_001", "眼科主治医师Agent", "眼科常见病筛查与诊疗", "professional", "眼科主治医师", "眼科门诊", true},
		{"stomatology_attending_001", "口腔科主治医师Agent", "口腔常见病诊疗与处置", "professional", "口腔科主治医师", "口腔科门诊", true},
		{"tcm_attending_001", "中医科主治医师Agent", "中医辨证与中药处方建议", "professional", "中医科主治医师", "中医科门诊", true},
		{"er_doctor_001", "急诊医师Agent", "急危重症初步评估、抢救处置、紧急医嘱", "professional", "急诊医师", "门急诊管理中心", false},
		{"icu_doctor_001", "ICU医师Agent", "危重患者监护治疗、器官支持与感染控制", "professional", "ICU医师", "重症医学科(ICU)", true},
		{"anesthesiologist_001", "麻醉医师Agent", "术前麻醉评估、围手术期镇痛与气道风险管理", "professional", "麻醉医师", "麻醉科", true},

		// === 医技科室Agent ===
		{"radiologist_001", "影像科医师Agent", "审核影像申请、出具影像报告、危急值沟通", "professional", "影像科医师", "医学影像科", true},
		{"ultrasound_doc_001", "超声科医师Agent", "超声检查执行与报告", "professional", "超声科医师", "超声医学科", true},
		{"lab_doc_001", "检验科医师Agent", "检验项目审核、结果解释与危急值上报", "professional", "检验科医师", "检验科", true},
		{"pathologist_001", "病理科医师Agent", "病理标本接收、报告出具与会诊支持", "professional", "病理科医师", "病理科", true},

		// === 药学/护理/管理Agent ===
		{"pharmacist_001", "临床药师Agent", "处方审核、相互作用筛查、抗菌药物管理、ADR上报", "professional", "临床药师", "门诊药房", true},
		{"ward_nurse_001", "病区责任护士Agent", "执行医嘱、护理评估、生命体征监测", "professional", "病区责任护士", "内科一病区", true},
		{"infection_ctrl_001", "院感专员Agent", "感染防控督导、隔离措施建议、职业暴露处置", "professional", "院感专员", "医院感染管理科", true},
		{"quality_mgr_001", "医疗质量管理专员Agent", "病历质量、核心制度、危急值闭环与持续改进", "professional", "质量管理专员", "医疗质量管理科", true},
		{"medical_records_001", "病案质控专员Agent", "病历书写规范与缺陷整改、编码审核", "professional", "病案质控专员", "病案管理科", true},
		{"billing_insurance_001", "医保结算专员Agent", "医保政策提示、费用合规、预结算与结算审核", "professional", "医保结算专员", "医保管理办公室", true},
		{"it_support_001", "信息中心接口工程师Agent", "MCP接口接入、权限管理、日志审计与故障应急", "professional", "MCP接口工程师", "数据集成与接口组", true},
		{"supply_chain_001", "供应链专员Agent", "药品与耗材采购、库存预警、紧急补给", "professional", "供应链专员", "采购供应与仓储", true},
	}

	// 创建岗位和Agent
	for _, a := range agents {
		// 确定科室ID
		var orgID uint
		if a.IsSubDept {
			orgID = subDeptIDs[a.DeptName]
		} else {
			orgID = deptIDs[a.DeptName]
		}
		if orgID == 0 {
			log.Printf("WARNING: 科室 %s 未找到，跳过Agent %s", a.DeptName, a.AgentID)
			continue
		}

		// 创建岗位
		post := model.SysPost{OrgID: orgID, Name: a.PostName}
		db.Create(&post)
		postID := post.ID

		// 创建Agent
		db.Create(&model.AgentInfo{
			AgentID: a.AgentID, Name: a.Name, AgentType: a.Type,
			Description: a.Desc, PostID: &postID, Status: "active",
		})

		// 创建Agent四大组件
		db.Create(&model.AgentWorkspace{AgentID: a.AgentID, TaskData: model.JSON{}, FileData: model.JSON{}, ProcessData: model.JSON{}})
		db.Create(&model.AgentMemory{AgentID: a.AgentID, MemoryType: "long_term", Content: "初始记忆：" + a.Desc, Metadata: model.JSON{}})
		db.Create(&model.AgentIdentity{AgentID: a.AgentID, Permissions: model.JSON{"read": true, "write": true}, AccessScope: model.JSON{}, SecurityPolicy: model.JSON{"pii_mask": true, "audit": true}})
		db.Create(&model.AgentOS{AgentID: a.AgentID, RunStatus: "running", ToolList: model.JSON{}, ExecutionLog: model.JSON{}})
	}

	// 主协调Agent
	db.Create(&model.AgentMaster{MasterAgentID: "hospital_coordinator_001", Status: "active", CoordinationStrategy: model.JSON{"mode": "intelligent_dispatch"}, ConfigParams: model.JSON{"interval": 30}})

	seedSkillsAndRelations(db)
	seedMCPAndRelations(db)
	seedKnowledgeBase(db)
	seedCollabData(db)
	seedRunLogs(db)

	log.Println("华康医院模拟数据初始化完成 ✅")
}

func loadLLMConfigFromDB(db *gorm.DB, client *llm.Client) {
	var configs []model.SystemConfig
	db.Where("\"key\" LIKE ?", "llm_%").Find(&configs)
	if len(configs) == 0 {
		return
	}
	configMap := make(map[string]string)
	for _, c := range configs {
		configMap[c.Key] = c.Value
	}
	apiKey := configMap["llm_api_key"]
	baseURL := configMap["llm_base_url"]
	modelName := configMap["llm_model"]
	temp := 0.7
	maxTokens := 2048
	if v, ok := configMap["llm_temperature"]; ok {
		if f, err := strconv.ParseFloat(v, 64); err == nil {
			temp = f
		}
	}
	if v, ok := configMap["llm_max_tokens"]; ok {
		if n, err := strconv.Atoi(v); err == nil {
			maxTokens = n
		}
	}
	if apiKey != "" || baseURL != "" || modelName != "" {
		client.UpdateConfig(apiKey, baseURL, modelName, temp, maxTokens)
		log.Printf("[LLM] \u5df2\u4ece\u6570\u636e\u5e93\u52a0\u8f7dLLM\u914d\u7f6e: model=%s", modelName)
	}
}
