package handler

import (
	"multi-agent-platform/internal/mcp"
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// MCPHandler MCP接口处理器
type MCPHandler struct {
	db *gorm.DB
}

// NewMCPHandler 创建MCP处理器
func NewMCPHandler(db *gorm.DB) *MCPHandler {
	return &MCPHandler{db: db}
}

// RegisterRoutes 注册MCP路由
func (h *MCPHandler) RegisterRoutes(rg *gin.RouterGroup) {
	// MCP注册中心管理
	rg.GET("/mcp-registry", h.ListRegistry)
	rg.GET("/mcp-registry/:name", h.GetMCPInfo)

	// 患者信息接口
	rg.GET("/patient/:id", h.GetPatient)
	
	// 检验接口
	rg.GET("/lab-result", h.GetLabResult)
	rg.GET("/lab-result/:patient_id", h.GetPatientLabResults)
	
	// 病历接口
	rg.GET("/medical-record/:patient_id", h.GetMedicalRecord)
	
	// 处方接口
	rg.GET("/prescription/:patient_id", h.GetPrescription)
	
	// 药品接口
	rg.GET("/drug/:code", h.GetDrugInfo)
	rg.GET("/drugs", h.ListDrugs)
	
	// 预约接口
	rg.GET("/appointment/:patient_id", h.GetAppointment)
	
	// 费用接口
	rg.GET("/billing/:patient_id", h.GetBilling)
	
	// 影像接口
	rg.GET("/pacs/image/:patient_id", h.GetPACSImage)
	
	// 护理记录
	rg.GET("/nursing-record/:patient_id", h.GetNursingRecord)
	
	// LLM接口
	rg.POST("/llm/chat", h.LLMChat)
	rg.POST("/llm/analyze-lab", h.AnalyzeLabResult)
	rg.POST("/llm/diagnosis-suggest", h.DiagnosisSuggest)
}

// ==================== MCP Registry API ====================

// ListRegistry 列出所有注册的MCP
func (h *MCPHandler) ListRegistry(c *gin.Context) {
	registry := mcp.GetRegistry()
	clients := registry.List()
	
	result := make([]gin.H, 0, len(clients))
	for name, client := range clients {
		result = append(result, gin.H{
			"name":      name,
			"endpoint":  client.GetEndpoint(),
			"is_mock":   client.IsMock(),
			"available": true,
		})
	}
	
	c.JSON(http.StatusOK, gin.H{
		"data":   result,
		"total":  len(result),
		"status": "ok",
	})
}

// GetMCPInfo 获取指定MCP信息
func (h *MCPHandler) GetMCPInfo(c *gin.Context) {
	name := c.Param("name")
	registry := mcp.GetRegistry()
	client := registry.Get(name)
	
	if client == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "MCP不存在"})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"name":      name,
		"endpoint":  client.GetEndpoint(),
		"is_mock":   client.IsMock(),
		"available": true,
	})
}

// ==================== Patient API ====================

// GetPatient 获取患者信息
func (h *MCPHandler) GetPatient(c *gin.Context) {
	patientID := c.Param("id")
	if patientID == "" {
		patientID = "P001"
	}
	
	// 调用卫宁MCP
	result, err := mcp.CallMCP("weining", "patient.get", map[string]interface{}{
		"patient_id": patientID,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "weining_mock",
		"data":      result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// ==================== Lab API ====================

// GetLabResult 获取检验结果（通用）
func (h *MCPHandler) GetLabResult(c *gin.Context) {
	patientID := c.Query("patient_id")
	testType := c.DefaultQuery("test_type", "blood_routine")
	
	if patientID == "" {
		patientID = "P001"
	}
	
	result, err := mcp.CallMCP("lis", "lab_result.query", map[string]interface{}{
		"patient_id": patientID,
		"test_type":  testType,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "lis_mock",
		"data":      result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// GetPatientLabResults 获取患者所有检验结果
func (h *MCPHandler) GetPatientLabResults(c *gin.Context) {
	patientID := c.Param("patient_id")
	if patientID == "" {
		patientID = "P001"
	}
	
	// 获取血常规
	bloodResult, _ := mcp.CallMCP("lis", "lab_result.query", map[string]interface{}{
		"patient_id": patientID,
		"test_type":  "blood_routine",
	})
	
	// 获取生化
	bioResult, _ := mcp.CallMCP("lis", "lab_result.query", map[string]interface{}{
		"patient_id": patientID,
		"test_type":  "biochemistry",
	})
	
	c.JSON(http.StatusOK, gin.H{
		"source":        "lis_mock",
		"patient_id":    patientID,
		"blood_routine": bloodResult,
		"biochemistry":  bioResult,
		"timestamp":     "2025-01-29T00:00:00Z",
	})
}

// ==================== Medical Record API ====================

// GetMedicalRecord 获取病历信息
func (h *MCPHandler) GetMedicalRecord(c *gin.Context) {
	patientID := c.Param("patient_id")
	visitType := c.DefaultQuery("visit_type", "门诊")
	
	if patientID == "" {
		patientID = "P001"
	}
	
	result, err := mcp.CallMCP("weining", "medical_record.get", map[string]interface{}{
		"patient_id": patientID,
		"visit_type": visitType,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "weining_mock",
		"data":      result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// ==================== Prescription API ====================

// GetPrescription 获取处方信息
func (h *MCPHandler) GetPrescription(c *gin.Context) {
	patientID := c.Param("patient_id")
	
	if patientID == "" {
		patientID = "P001"
	}
	
	result, err := mcp.CallMCP("weining", "prescription.get", map[string]interface{}{
		"patient_id": patientID,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "weining_mock",
		"data":      result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// ==================== Drug API ====================

// GetDrugInfo 获取药品信息
func (h *MCPHandler) GetDrugInfo(c *gin.Context) {
	drugCode := c.Param("code")
	
	if drugCode == "" {
		drugCode = "D001"
	}
	
	result, err := mcp.CallMCP("weining", "drug.get", map[string]interface{}{
		"drug_code": drugCode,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "weining_mock",
		"data":      result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// ListDrugs 列出所有药品
func (h *MCPHandler) ListDrugs(c *gin.Context) {
	drugs := []struct {
		Code  string `json:"code"`
		Name  string `json:"name"`
		Stock int    `json:"stock"`
	}{
		{"D001", "阿莫西林胶囊", 500},
		{"D002", "布洛芬缓释胶囊", 800},
		{"D003", "氨氯地平片", 300},
		{"D004", "二甲双胍片", 600},
		{"D005", "奥美拉唑肠溶胶囊", 400},
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source": "weining_mock",
		"data":   drugs,
		"total":  len(drugs),
	})
}

// ==================== Appointment API ====================

// GetAppointment 获取预约信息
func (h *MCPHandler) GetAppointment(c *gin.Context) {
	patientID := c.Param("patient_id")
	
	if patientID == "" {
		patientID = "P001"
	}
	
	result, err := mcp.CallMCP("weining", "appointment.get", map[string]interface{}{
		"patient_id": patientID,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "weining_mock",
		"data":      result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// ==================== Billing API ====================

// GetBilling 获取费用结算信息
func (h *MCPHandler) GetBilling(c *gin.Context) {
	patientID := c.Param("patient_id")
	visitID := c.Query("visit_id")
	
	if patientID == "" {
		patientID = "P001"
	}
	if visitID == "" {
		visitID = "V001"
	}
	
	result, err := mcp.CallMCP("weining", "billing.get", map[string]interface{}{
		"patient_id": patientID,
		"visit_id":   visitID,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "weining_mock",
		"data":      result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// ==================== PACS API ====================

// GetPACSImage 获取影像信息
func (h *MCPHandler) GetPACSImage(c *gin.Context) {
	patientID := c.Param("patient_id")
	
	if patientID == "" {
		patientID = "P001"
	}
	
	result, err := mcp.CallMCP("pacs", "image.query", map[string]interface{}{
		"patient_id": patientID,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "pacs_mock",
		"data":      result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// ==================== Nursing API ====================

// GetNursingRecord 获取护理记录
func (h *MCPHandler) GetNursingRecord(c *gin.Context) {
	patientID := c.Param("patient_id")
	
	if patientID == "" {
		patientID = "P001"
	}
	
	record := mcp.GenerateMockNursingRecord(patientID)
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "emr_mock",
		"data":      record,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// ==================== LLM API ====================

// LLMChat LLM聊天接口
func (h *MCPHandler) LLMChat(c *gin.Context) {
	var req struct {
		Model  string `json:"model"`
		Prompt string `json:"prompt"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	
	if req.Model == "" {
		req.Model = "qwen-max"
	}
	
	// 调用LLM MCP
	mcpName := "llm_qianwen"
	if req.Model == "ernie-4" {
		mcpName = "llm_duobao"
	}
	
	result, err := mcp.CallMCP(mcpName, "chat.complete", map[string]interface{}{
		"prompt": req.Prompt,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"model":     req.Model,
		"source":    mcpName + "_mock",
		"response":  result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}

// AnalyzeLabResult 检验结果AI分析
func (h *MCPHandler) AnalyzeLabResult(c *gin.Context) {
	var req struct {
		PatientID string `json:"patient_id"`
		TestType  string `json:"test_type"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	
	if req.PatientID == "" {
		req.PatientID = "P001"
	}
	if req.TestType == "" {
		req.TestType = "blood_routine"
	}
	
	// 先获取检验数据
	labResult, err := mcp.CallMCP("lis", "lab_result.query", map[string]interface{}{
		"patient_id": req.PatientID,
		"test_type":  req.TestType,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	// 调用LLM分析
	labJSON := mcp.ToJSON(labResult)
	prompt := "请分析以下检验结果，提供详细的临床意义解读和建议：" + labJSON
	
	llmResult, _ := mcp.CallMCP("llm_qianwen", "chat.complete", map[string]interface{}{
		"prompt": prompt,
	})
	
	c.JSON(http.StatusOK, gin.H{
		"source":     "llm_analysis",
		"lab_data":   labResult,
		"analysis":   llmResult,
		"timestamp":  "2025-01-29T00:00:00Z",
	})
}

// DiagnosisSuggest 诊断建议
func (h *MCPHandler) DiagnosisSuggest(c *gin.Context) {
	var req struct {
		PatientID    string `json:"patient_id"`
		Symptoms     string `json:"symptoms"`
		LabResults   string `json:"lab_results"`
		MedicalHistory string `json:"medical_history"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	
	// 构建prompt
	prompt := "作为医疗助手，请根据以下信息提供诊断建议：\n"
	if req.Symptoms != "" {
		prompt += "主诉症状：" + req.Symptoms + "\n"
	}
	if req.LabResults != "" {
		prompt += "检验结果：" + req.LabResults + "\n"
	}
	if req.MedicalHistory != "" {
		prompt += "病史：" + req.MedicalHistory + "\n"
	}
	prompt += "请给出初步诊断建议和进一步检查建议。"
	
	// 调用LLM
	result, err := mcp.CallMCP("llm_qianwen", "chat.complete", map[string]interface{}{
		"prompt": prompt,
	})
	
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"source":    "llm_diagnosis",
		"response":  result,
		"timestamp": "2025-01-29T00:00:00Z",
	})
}