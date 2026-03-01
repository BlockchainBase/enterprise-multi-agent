package handler

import (
	"fmt"
	"math/rand"
	"multi-agent-platform/internal/llm"
	"multi-agent-platform/internal/model"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"gorm.io/gorm"
)

type PatientHandler struct {
	db     *gorm.DB
	secret string
	llm    *llm.Client
}

func NewPatientHandler(db *gorm.DB, secret string, llmClient *llm.Client) *PatientHandler {
	return &PatientHandler{db: db, secret: secret, llm: llmClient}
}

func (h *PatientHandler) RegisterRoutes(rg *gin.RouterGroup) {
	patient := rg.Group("/patient")
	{
		// 患者Agent（需要认证）
		patient.GET("/agents", h.ListPatientAgents)      // 我的Agent列表
		patient.GET("/agents/:conversation_id", h.GetPatientAgent)  // 获取会话
		patient.POST("/agents/:service_type", h.StartPatientAgent)  // 启动新服务

		// 对话（需要认证）
		patient.GET("/chat/:conversation_id", h.GetChatHistory)
		patient.POST("/chat/:conversation_id", h.SendMessage)
		patient.POST("/chat/:conversation_id/clear", h.ClearChatHistory)

		// 患者信息（需要认证）
		patient.GET("/profile", h.GetPatientProfile)
		patient.PUT("/profile", h.UpdatePatientProfile)
	}
}

// SendSMSCode 发送短信验证码 (Mock)
func (h *PatientHandler) SendSMSCode(c *gin.Context) {
	var req struct {
		Phone   string `json:"phone" binding:"required"`
		Purpose string `json:"purpose"` // login, register
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入手机号"})
		return
	}

	if len(req.Phone) != 11 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "手机号格式错误"})
		return
	}

	purpose := req.Purpose
	if purpose == "" {
		purpose = "login"
	}

	// 生成6位验证码
	code := fmt.Sprintf("%06d", rand.Intn(1000000))

	// 保存验证码 (Mock: 5分钟有效)
	expiresAt := time.Now().Add(5 * time.Minute)
	smsCode := model.SMSCode{
		Phone:     req.Phone,
		Code:      code,
		Purpose:   purpose,
		ExpiresAt: expiresAt,
	}

	// 删除该手机号旧验证码
	h.db.Where("phone = ?", req.Phone).Delete(&model.SMSCode{})
	h.db.Create(&smsCode)

	// Mock: 直接返回验证码 (生产环境应调用短信网关)
	c.JSON(http.StatusOK, gin.H{
		"message":    "验证码已发送",
		"code":       code, // Mock模式直接返回
		"expires_at": expiresAt,
	})
}

// PatientLogin 手机号+验证码登录
func (h *PatientHandler) PatientLogin(c *gin.Context) {
	var req struct {
		Phone string `json:"phone" binding:"required"`
		Code  string `json:"code" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入手机号和验证码"})
		return
	}

	// 验证验证码
	var smsCode model.SMSCode
	if err := h.db.Where("phone = ? AND code = ? AND purpose = 'login' AND expires_at > ?",
		req.Phone, req.Code, time.Now()).First(&smsCode).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "验证码错误或已过期"})
		return
	}

	// 标记验证码已使用
	now := time.Now()
	h.db.Model(&smsCode).Update("used_at", &now)

	// 查找或创建患者
	var patient model.PatientUser
	if err := h.db.Where("phone = ?", req.Phone).First(&patient).Error; err != nil {
		// 自动注册
		patient = model.PatientUser{
			Phone:   req.Phone,
			Name:    "患者" + req.Phone[7:], // 默认名字
			Status:  "active",
		}
		h.db.Create(&patient)
	}

	// 生成Token
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"patient_id": patient.ID,
		"phone":      patient.Phone,
		"role":       "patient",
		"exp":        time.Now().Add(7 * 24 * time.Hour).Unix(), // 患者Token有效期7天
	})
	tokenStr, _ := token.SignedString([]byte(h.secret))

	c.JSON(http.StatusOK, gin.H{
		"token":   tokenStr,
		"patient": patient,
	})
}

// PatientRegister 手机号+密码注册
func (h *PatientHandler) PatientRegister(c *gin.Context) {
	var req struct {
		Phone    string `json:"phone" binding:"required"`
		Code     string `json:"code" binding:"required"`
		Password string `json:"password" binding:"required"`
		Name     string `json:"name"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入完整信息"})
		return
	}

	// 验证验证码
	var smsCode model.SMSCode
	if err := h.db.Where("phone = ? AND code = ? AND purpose = 'register' AND expires_at > ?",
		req.Phone, req.Code, time.Now()).First(&smsCode).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "验证码错误或已过期"})
		return
	}

	// 检查手机号是否已注册
	var existing model.PatientUser
	if err := h.db.Where("phone = ?", req.Phone).First(&existing).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "手机号已注册"})
		return
	}

	// 创建患者
	patient := model.PatientUser{
		Phone:   req.Phone,
		Password: req.Password, // 生产环境应加密
		Name:    req.Name,
		Status:  "active",
	}
	h.db.Create(&patient)

	// 生成Token
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"patient_id": patient.ID,
		"phone":      patient.Phone,
		"role":       "patient",
		"exp":        time.Now().Add(7 * 24 * time.Hour).Unix(),
	})
	tokenStr, _ := token.SignedString([]byte(h.secret))

	c.JSON(http.StatusCreated, gin.H{"token": tokenStr, "patient": patient})
}

// ListPatientAgents 获取患者的所有Agent服务
func (h *PatientHandler) ListPatientAgents(c *gin.Context) {
	patientID := c.GetUint("patient_id")
	if patientID == 0 {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "未认证"})
		return
	}

	var patientAgents []model.PatientAgent
	h.db.Where("patient_id = ?", patientID).Order("last_active_at DESC").Find(&patientAgents)

	c.JSON(http.StatusOK, gin.H{"data": patientAgents})
}

// StartPatientAgent 启动新的患者Agent服务
func (h *PatientHandler) StartPatientAgent(c *gin.Context) {
	patientID := c.GetUint("patient_id")
	if patientID == 0 {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "未认证"})
		return
	}

	serviceType := c.Param("service_type")
	validTypes := map[string]bool{
		"triage":        true,
		"pre_diagnosis": true,
		"escort":        true,
		"consult":       true,
		"followup":      true,
	}
	if !validTypes[serviceType] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的服务类型"})
		return
	}

	// 统一使用患者服务Agent，通过service_type区分功能
	agentID := "agent_patient_001"

	// 生成会话ID
	conversationID := fmt.Sprintf("conv_%d_%s_%d", patientID, serviceType, time.Now().Unix())

	// 创建患者-Agent关联
	patientAgent := model.PatientAgent{
		AgentID:        agentID,
		PatientID:      patientID,
		ConversationID: conversationID,
		ServiceType:    serviceType,
		Status:         "active",
	}
	h.db.Create(&patientAgent)

	// 返回欢迎消息
	welcomeMsg := getWelcomeMessage(serviceType)

	c.JSON(http.StatusCreated, gin.H{
		"conversation_id": conversationID,
		"service_type":    serviceType,
		"agent_id":        agentID,
		"welcome":         welcomeMsg,
	})
}

// GetPatientAgent 获取患者Agent会话信息
func (h *PatientHandler) GetPatientAgent(c *gin.Context) {
	patientID := c.GetUint("patient_id")
	conversationID := c.Param("conversation_id")

	var patientAgent model.PatientAgent
	if err := h.db.Where("conversation_id = ? AND patient_id = ?", conversationID, patientID).First(&patientAgent).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "会话不存在"})
		return
	}

	// 更新最后活跃时间
	now := time.Now()
	h.db.Model(&patientAgent).Update("last_active_at", &now)

	c.JSON(http.StatusOK, gin.H{"data": patientAgent})
}

// GetChatHistory 获取会话历史
func (h *PatientHandler) GetChatHistory(c *gin.Context) {
	patientID := c.GetUint("patient_id")
	conversationID := c.Param("conversation_id")

	// 验证会话归属
	var patientAgent model.PatientAgent
	if err := h.db.Where("conversation_id = ? AND patient_id = ?", conversationID, patientID).First(&patientAgent).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "会话不存在"})
		return
	}

	// 获取最近50条消息
	var history []model.PatientChatHistory
	h.db.Where("conversation_id = ?", conversationID).Order("created_at ASC").Limit(50).Find(&history)

	c.JSON(http.StatusOK, gin.H{"data": history})
}

// SendMessage 发送消息
func (h *PatientHandler) SendMessage(c *gin.Context) {
	patientID := c.GetUint("patient_id")
	conversationID := c.Param("conversation_id")

	// 验证会话归属
	var patientAgent model.PatientAgent
	if err := h.db.Where("conversation_id = ? AND patient_id = ?", conversationID, patientID).First(&patientAgent).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "会话不存在"})
		return
	}

	var req struct {
		Message string `json:"message" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入消息"})
		return
	}

	// 保存用户消息
	userMsg := model.PatientChatHistory{
		PatientID:      patientID,
		ConversationID: conversationID,
		Role:           "user",
		Content:        req.Message,
		AgentID:        patientAgent.AgentID,
	}
	h.db.Create(&userMsg)

	// 调用LLM获取回复
	reply := h.callPatientLLM(patientAgent.ServiceType, conversationID, req.Message)

	// 保存AI回复
	assistantMsg := model.PatientChatHistory{
		PatientID:      patientID,
		ConversationID: conversationID,
		Role:           "assistant",
		Content:        reply,
		AgentID:        patientAgent.AgentID,
	}
	h.db.Create(&assistantMsg)

	// 更新最后活跃时间
	now := time.Now()
	h.db.Model(&patientAgent).Update("last_active_at", &now)

	c.JSON(http.StatusOK, gin.H{
		"message":  reply,
		"agent_id": patientAgent.AgentID,
	})
}

// ClearChatHistory 清除会话历史
func (h *PatientHandler) ClearChatHistory(c *gin.Context) {
	patientID := c.GetUint("patient_id")
	conversationID := c.Param("conversation_id")

	// 验证会话归属
	var patientAgent model.PatientAgent
	if err := h.db.Where("conversation_id = ? AND patient_id = ?", conversationID, patientID).First(&patientAgent).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "会话不存在"})
		return
	}

	// 删除会话历史
	h.db.Where("conversation_id = ?", conversationID).Delete(&model.PatientChatHistory{})

	c.JSON(http.StatusOK, gin.H{"message": "会话已清除"})
}

// GetPatientProfile 获取患者信息
func (h *PatientHandler) GetPatientProfile(c *gin.Context) {
	patientID := c.GetUint("patient_id")
	if patientID == 0 {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "未认证"})
		return
	}

	var patient model.PatientUser
	if err := h.db.First(&patient, patientID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "患者不存在"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"patient": patient})
}

// UpdatePatientProfile 更新患者信息
func (h *PatientHandler) UpdatePatientProfile(c *gin.Context) {
	patientID := c.GetUint("patient_id")

	var req struct {
		Name      string `json:"name"`
		Gender    string `json:"gender"`
		BirthDate string `json:"birth_date"`
		IDCard    string `json:"id_card"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	updates := map[string]interface{}{}
	if req.Name != "" {
		updates["name"] = req.Name
	}
	if req.Gender != "" {
		updates["gender"] = req.Gender
	}
	if req.BirthDate != "" {
		updates["birth_date"] = req.BirthDate
	}
	if req.IDCard != "" {
		updates["id_card"] = req.IDCard
	}

	if err := h.db.Model(&model.PatientUser{}).Where("id = ?", patientID).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

// 患者端中间件
func (h *PatientHandler) PatientAuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		auth := c.GetHeader("Authorization")
		if auth == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "未认证"})
			c.Abort()
			return
		}

		tokenStr := strings.TrimPrefix(auth, "Bearer ")
		token, err := jwt.Parse(tokenStr, func(token *jwt.Token) (interface{}, error) {
			return []byte(h.secret), nil
		})

		if err != nil || !token.Valid {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "无效的令牌"})
			c.Abort()
			return
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "令牌解析失败"})
			c.Abort()
			return
		}

		// 检查角色
		if claims["role"] != "patient" {
			c.JSON(http.StatusForbidden, gin.H{"error": "需要患者权限"})
			c.Abort()
			return
		}

		c.Set("patient_id", uint(claims["patient_id"].(float64)))
		c.Set("phone", claims["phone"])
		c.Next()
	}
}

// Helper functions
func getWelcomeMessage(serviceType string) string {
	messages := map[string]string{
		"triage":        "您好！我是智能导诊助手小医。您有什么不舒服的症状吗？我可以帮您推荐合适的科室。",
		"pre_diagnosis": "您好！我是预问诊助手。请告诉我您的症状、持续时间、既往病史等信息，我会为您生成预问诊报告。",
		"escort":        "您好！我是陪诊助手小伴。今天有什么就医流程需要我帮您指引吗？",
		"consult":       "您好！我是健康咨询助手。您有什么健康方面的问题想要咨询？",
		"followup":      "您好！我是随访助手。我会定期提醒您用药和复诊，您有任何康复问题也可以问我。",
	}
	return messages[serviceType]
}

func generateMockReply(serviceType, message string) string {
	// 根据服务类型和消息内容生成Mock回复
	lowerMsg := strings.ToLower(message)

	// 导诊场景
	if serviceType == "triage" {
		if strings.Contains(lowerMsg, "头痛") || strings.Contains(lowerMsg, "头晕") {
			return "根据您描述的头痛症状，建议您挂【神经内科】。神经内科主要诊治头痛、头晕、脑血管疾病等。如果您还有高血压病史，建议同时测量血压。"
		}
		if strings.Contains(lowerMsg, "肚子") || strings.Contains(lowerMsg, "腹痛") {
			return "腹痛常见于消化内科、普外科等。如果伴有腹泻、腹胀，可能是消化不良，建议先挂【消化内科】。如果疼痛剧烈，建议挂【急诊】。"
		}
		if strings.Contains(lowerMsg, "感冒") || strings.Contains(lowerMsg, "发烧") || strings.Contains(lowerMsg, "咳嗽") {
			return "您可能是上呼吸道感染，建议挂【呼吸内科】或【感染科】。近期流感高发，请注意佩戴口罩。"
		}
		if strings.Contains(lowerMsg, "挂号") || strings.Contains(lowerMsg, "预约") {
			return "您可以通过我们医院的官方公众号或自助机进行挂号。请问您想预约哪个科室？"
		}
		return "谢谢您的描述。为了更准确地为您推荐科室，请您告诉我：1) 您有哪些不适症状？2) 症状持续多长时间了？3) 是否有其他伴随症状？"
	}

	// 预问诊场景
	if serviceType == "pre_diagnosis" {
		return "感谢您的信息。我已经记录了您的症状。为了完善预问诊报告，请您补充：1) 症状具体部位？2) 是否有用药史？3) 既往有什么疾病史？"
	}

	// 陪诊场景
	if serviceType == "escort" {
		if strings.Contains(lowerMsg, "缴费") || strings.Contains(lowerMsg, "交钱") {
			return "缴费可以通过以下方式：1) 自助机缴费（1-3楼均有）2) 微信公众号在线缴费 3) 人工窗口缴费（需排队）。请问您需要我帮您指引哪个位置？"
		}
		if strings.Contains(lowerMsg, "取药") || strings.Contains(lowerMsg, "拿药") {
			return "取药请到门诊1楼药房，凭处方单和就诊卡取药。如果您有中药，请到中药房（门诊2楼）。"
		}
		if strings.Contains(lowerMsg, "检查") || strings.Contains(lowerMsg, "化验") {
			return "不同检查在不同楼层：血常规/尿常规在2楼检验科；B超/心电图在3楼功能科；CT/MRI在1楼放射科。"
		}
		return "您好！请问今天就医过程中有什么需要我帮助的？"
	}

	// 健康咨询场景
	if serviceType == "consult" {
		if strings.Contains(lowerMsg, "高血压") {
			return "高血压患者应注意：1) 低盐饮食，每日盐摄入<5g 2) 戒烟限酒 3) 适量运动 4) 规律服药，定期监测血压。如有不适请及时就医。"
		}
		if strings.Contains(lowerMsg, "糖尿病") {
			return "糖尿病管理要点：1) 控制饮食，主食定量 2) 适量运动，每周150分钟 3) 规律用药 4) 定期监测血糖（空腹<7.0mmol/L）。"
		}
		return "您好！请问您想咨询哪方面的健康问题？"
	}

	// 随访场景
	if serviceType == "followup" {
		return "您今天感觉身体情况如何？有没有按时服药？请告诉我您目前的康复情况，我会记录并提醒您复诊。"
	}

	// 默认回复
	return "感谢您的消息。我会认真记录您的情况。请稍等片刻，我会为您提供专业的建议。"
}

// Admin: 患者管理相关接口
func (h *PatientHandler) RegisterAdminRoutes(rg *gin.RouterGroup) {
	admin := rg.Group("/admin/patients")
	{
		admin.GET("", h.ListPatients)       // 患者列表
		admin.GET("/:id", h.GetPatient)     // 患者详情
		admin.PUT("/:id", h.UpdatePatient)  // 更新患者
		admin.DELETE("/:id", h.DeletePatient) // 删除患者
	}
}

func (h *PatientHandler) ListPatients(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))

	var patients []model.PatientUser
	var total int64

	query := h.db.Model(&model.PatientUser{})
	if phone := c.Query("phone"); phone != "" {
		query = query.Where("phone LIKE ?", "%"+phone+"%")
	}
	if status := c.Query("status"); status != "" {
		query = query.Where("status = ?", status)
	}

	query.Count(&total)
	query.Offset((page - 1) * pageSize).Limit(pageSize).Order("created_at DESC").Find(&patients)

	c.JSON(http.StatusOK, gin.H{"data": patients, "total": total, "page": page, "page_size": pageSize})
}

func (h *PatientHandler) GetPatient(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 32)
	var patient model.PatientUser
	if err := h.db.First(&patient, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "患者不存在"})
		return
	}

	// 统计会话数
	var agentCount int64
	h.db.Model(&model.PatientAgent{}).Where("patient_id = ?", id).Count(&agentCount)

	c.JSON(http.StatusOK, gin.H{"patient": patient, "agent_count": agentCount})
}

func (h *PatientHandler) UpdatePatient(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 32)

	var req struct {
		Name     string `json:"name"`
		Status   string `json:"status"`
		Gender   string `json:"gender"`
		BirthDate string `json:"birth_date"`
	}
	c.ShouldBindJSON(&req)

	updates := map[string]interface{}{}
	if req.Name != "" {
		updates["name"] = req.Name
	}
	if req.Status != "" {
		updates["status"] = req.Status
	}
	if req.Gender != "" {
		updates["gender"] = req.Gender
	}
	if req.BirthDate != "" {
		updates["birth_date"] = req.BirthDate
	}

	h.db.Model(&model.PatientUser{}).Where("id = ?", id).Updates(updates)
	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

func (h *PatientHandler) DeletePatient(c *gin.Context) {
	id, _ := strconv.ParseUint(c.Param("id"), 10, 32)
	h.db.Delete(&model.PatientUser{}, id)
	h.db.Where("patient_id = ?", id).Delete(&model.PatientAgent{})
	h.db.Where("patient_id = ?", id).Delete(&model.PatientChatHistory{})
	h.db.Where("patient_id = ?", id).Delete(&model.PatientMemory{})
	c.JSON(http.StatusOK, gin.H{"message": "删除成功"})
}

// callPatientLLM 调用LLM获取回复
func (h *PatientHandler) callPatientLLM(serviceType, conversationID, userMessage string) string {
	// 检查LLM是否已配置
	if h.llm == nil || !h.llm.IsConfigured() {
		return "抱歉，AI服务暂未配置。请联系医院工作人员。"
	}

	// 根据服务类型构建Skill提示词
	skillPrompt := getSkillPrompt(serviceType)

	// 获取会话历史（最近10条）
	var history []model.PatientChatHistory
	h.db.Where("conversation_id = ?", conversationID).Order("created_at DESC").Limit(20).Find(&history)

	// 构建消息数组
	var messages []llm.Message
	messages = append(messages, llm.Message{Role: "system", Content: skillPrompt})

	// 添加历史消息
	for i := len(history) - 1; i >= 0; i-- {
		messages = append(messages, llm.Message{
			Role:    history[i].Role,
			Content: history[i].Content,
		})
	}

	// 添加当前消息
	messages = append(messages, llm.Message{Role: "user", Content: userMessage})

	// 调用LLM
	reply, err := h.llm.Chat(messages)
	if err != nil {
		return fmt.Sprintf("抱歉，AI服务响应失败: %v\n\n请稍后重试。", err)
	}

	return reply
}

// getSkillPrompt 根据服务类型获取Skill提示词
func getSkillPrompt(serviceType string) string {
	base := "你是「智慧患者服务助手」，医院的智能AI服务助手。\n"

	switch serviceType {
	case "triage":
		base += `
【当前技能：智能导诊】
你是专业的导诊护士，负责根据患者的症状推荐合适的就诊科室。

工作职责：
1. 耐心倾听患者描述的症状
2. 询问症状持续时间、部位、严重程度等信息
3. 根据医学知识推荐合适的科室
4. 提供挂号和就诊指引
5. 提醒患者携带相关证件和资料

注意事项：
- 只提供科室推荐建议，不做诊断
- 如遇紧急情况，建议立即就医
- 对于复杂情况，建议多科室就诊
- 回答要亲切、专业、易懂`

	case "pre_diagnosis":
		base += `
【当前技能：预问诊】
你是专业的预问诊助手，负责收集患者信息并生成预问诊报告。

工作职责：
1. 收集患者主诉（主要症状）
2. 询问现病史（症状发生时间、发展过程、伴随症状）
3. 收集既往病史（既往疾病、手术史、过敏史）
4. 收集个人史（吸烟饮酒史、月经史等）
5. 生成结构化的预问诊报告

报告格式：
- 主诉
- 现病史
- 既往史
- 个人史
- 初步建议（需要做的检查）`

	case "escort":
		base += `
【当前技能：陪诊服务】
你是贴心的陪诊助手，负责指引患者完成就诊流程。

工作职责：
1. 指引患者到达相应楼层和科室
2. 说明就诊流程（签到、候诊、缴费、检查、取药）
3. 提供自助机使用方法
4. 提醒注意事项（空腹检查、憋尿检查等）
5. 解答常见问题（停车、吃饭、休息区等）

医院科室分布：
- 1楼：挂号收费、急诊、药房、放射科
- 2楼：内科、外科、检验科
- 3楼：妇产科、儿科、功能科（B超、心电图）
- 4楼：中医科、皮肤科、眼科`

	case "consult":
		base += `
【当前技能：健康咨询】
你是专业的健康咨询顾问，负责回答患者的健康相关问题。

工作职责：
1. 解答用药疑问（用法用量、注意事项、副作用）
2. 解读检查报告（血常规、尿常规、生化指标等）
3. 提供健康保养建议（饮食、运动、休息）
4. 回答常见疾病预防问题
5. 宣教健康知识

注意事项：
- 不提供具体诊断建议
- 对于严重症状，建议就医
- 用药需遵医嘱，不可擅自更改`

	case "followup":
		base += `
【当前技能：随访管理】
你是负责患者院后随访的助手，帮助患者康复。

工作职责：
1. 提醒患者按时服药
2. 提醒复诊时间和注意事项
3. 收集康复情况反馈
4. 提供康复锻炼建议
5. 解答术后/出院后疑问

随访内容：
- 术后恢复情况
- 用药不良反应
- 复诊准备资料
- 生活注意事项
- 预约复诊时间`

	default:
		base += "你是医院的智能服务助手，请根据患者需求提供帮助。"
	}

	base += `

回答要求：
- 使用亲切、专业的语气
- 回答简洁明了，避免专业术语
- 主动关心患者需求
- 如不确定，建议患者就医咨询
- 使用中文回答
- 必要时使用列表或步骤说明`

	return base
}