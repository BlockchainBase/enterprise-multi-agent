package handler

import (
	"fmt"
	"multi-agent-platform/internal/llm"
	"multi-agent-platform/internal/model"
	"net/http"
	"strings"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type CollabHandler struct {
	db  *gorm.DB
	llm *llm.Client
}

func NewCollabHandler(db *gorm.DB, llmClient *llm.Client) *CollabHandler {
	return &CollabHandler{db: db, llm: llmClient}
}

func (h *CollabHandler) RegisterRoutes(rg *gin.RouterGroup) {
	col := rg.Group("/collab")
	{
		col.GET("/tasks", h.ListTasks)
		col.POST("/tasks", h.CreateTask)
		col.PUT("/tasks/:id", h.UpdateTask)
		col.POST("/tasks/:id/chat", h.ChatByTask)
		col.POST("/chat/:agent_id", h.Chat)
		col.GET("/levels", h.ListLevels)
		col.GET("/levels/:agent_id", h.GetLevel)
		col.PUT("/levels/:agent_id", h.SwitchLevel)
	}
}

func (h *CollabHandler) ListTasks(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))
	var tasks []model.CollabTask
	var total int64
	query := h.db.Model(&model.CollabTask{}).Preload("Agent")
	if status := c.Query("status"); status != "" {
		query = query.Where("status = ?", status)
	}
	if agentID := c.Query("agent_id"); agentID != "" {
		query = query.Where("agent_id = ?", agentID)
	}
	query.Count(&total)
	query.Offset((page-1)*pageSize).Limit(pageSize).Order("created_at DESC").Find(&tasks)
	c.JSON(http.StatusOK, gin.H{"data": tasks, "total": total, "page": page, "page_size": pageSize})
}

func (h *CollabHandler) CreateTask(c *gin.Context) {
	var req struct {
		AgentID string `json:"agent_id" binding:"required"`
		Title   string `json:"title" binding:"required"`
		Content string `json:"content"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	task := model.CollabTask{
		TaskID:  fmt.Sprintf("task_%s", uuid.New().String()[:8]),
		AgentID: req.AgentID, Title: req.Title, Content: req.Content,
		Status: "pending", CollabLevel: "L2", ExecutionLog: model.JSON{},
	}
	if userIDVal, exists := c.Get("user_id"); exists {
		task.UserID = uint(userIDVal.(float64))
	}
	if err := h.db.Create(&task).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建任务失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"task": task})
}

func (h *CollabHandler) UpdateTask(c *gin.Context) {
	taskID := c.Param("id")
	var req struct{ Status string `json:"status"` }
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	updates := map[string]interface{}{"status": req.Status}
	if req.Status == "completed" {
		now := time.Now()
		updates["completed_at"] = &now
	}
	h.db.Model(&model.CollabTask{}).Where("task_id = ?", taskID).Updates(updates)
	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

// ChatByTask 通过任务ID聊天（从任务中提取agent_id）
func (h *CollabHandler) ChatByTask(c *gin.Context) {
	taskID := c.Param("id")
	var task model.CollabTask
	if err := h.db.Where("task_id = ?", taskID).First(&task).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "任务不存在"})
		return
	}
	// 将agent_id设置到context中，复用Chat逻辑
	c.Set("resolved_agent_id", task.AgentID)
	h.Chat(c)
}

// Chat 与Agent对话（调用大模型）
func (h *CollabHandler) Chat(c *gin.Context) {
	var req struct {
		Message string `json:"message" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入消息"})
		return
	}

	// 获取agent_id
	agentID := c.Param("agent_id")
	if agentID == "" {
		if resolved, exists := c.Get("resolved_agent_id"); exists {
			agentID = resolved.(string)
		}
	}

	// 检查LLM是否已配置
	if !h.llm.IsConfigured() {
		c.JSON(http.StatusOK, gin.H{
			"reply":  "⚠️ 大模型尚未配置。请前往【系统设置 → 大模型配置】页面，配置 API Key 和模型参数后即可开始对话。",
			"status": "unconfigured",
		})
		return
	}

	// 查找Agent信息
	var agent model.AgentInfo
	if err := h.db.Where("agent_id = ?", agentID).First(&agent).Error; err != nil {
		agent = model.AgentInfo{AgentID: agentID, Name: "AI助手", Description: "通用AI数字员工", AgentType: "professional"}
	}

	// 构建系统提示词
	systemPrompt := buildSystemPrompt(agent)

	// 获取最近聊天记录（最多10条，保持上下文）
	var memories []model.AgentMemory
	h.db.Where("agent_id = ? AND memory_type = ?", agentID, "chat").
		Order("created_at DESC").Limit(20).Find(&memories)

	// 构建消息数组
	messages := []llm.Message{{Role: "system", Content: systemPrompt}}
	for i := len(memories) - 1; i >= 0; i-- {
		m := memories[i]
		role := "user"
		if r, ok := m.Metadata["role"].(string); ok {
			role = r
		}
		messages = append(messages, llm.Message{Role: role, Content: m.Content})
	}
	messages = append(messages, llm.Message{Role: "user", Content: req.Message})

	// 调用大模型
	reply, err := h.llm.Chat(messages)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{
			"reply":  fmt.Sprintf("⚠️ 调用大模型失败: %v\n\n请检查【系统设置 → 大模型配置】中的配置是否正确。", err),
			"status": "error",
		})
		return
	}

	// 保存聊天记录到Agent记忆
	h.db.Create(&model.AgentMemory{
		AgentID: agentID, MemoryType: "chat", Content: req.Message,
		Metadata: model.JSON{"role": "user"},
	})
	h.db.Create(&model.AgentMemory{
		AgentID: agentID, MemoryType: "chat", Content: reply,
		Metadata: model.JSON{"role": "assistant"},
	})

	// 记录运行日志
	h.db.Create(&model.AgentRunLog{
		AgentID: agentID, Action: "llm_chat",
		Detail: fmt.Sprintf("用户: %s | 模型: %s", truncate(req.Message, 100), h.llm.GetModel()),
		Level: "info",
	})

	c.JSON(http.StatusOK, gin.H{
		"reply":  reply,
		"status": "processed",
		"model":  h.llm.GetModel(),
	})
}

func (h *CollabHandler) ListLevels(c *gin.Context) {
	var levels []model.CollabLevel
	h.db.Find(&levels)
	c.JSON(http.StatusOK, gin.H{"data": levels})
}

func (h *CollabHandler) GetLevel(c *gin.Context) {
	agentID := c.Param("agent_id")
	var level model.CollabLevel
	if err := h.db.Where("agent_id = ?", agentID).First(&level).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "协同等级未配置"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"level": level})
}

func (h *CollabHandler) SwitchLevel(c *gin.Context) {
	agentID := c.Param("agent_id")
	var req struct{ Level string `json:"level" binding:"required"` }
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	h.db.Model(&model.CollabLevel{}).Where("agent_id = ?", agentID).Update("current_level", req.Level)
	c.JSON(http.StatusOK, gin.H{"message": fmt.Sprintf("协同等级已切换为 %s", req.Level)})
}

// buildSystemPrompt 根据Agent信息构建系统提示词
func buildSystemPrompt(agent model.AgentInfo) string {
	base := fmt.Sprintf("你是「%s」", agent.Name)
	if agent.Description != "" {
		base += "，" + agent.Description
	}
	base += "。\n"

	// 根据AgentID或类型匹配专属角色提示词
	switch {
	case agent.AgentType == "coordinator" || strings.Contains(agent.AgentID, "coord"):
		base += `
你是企业多Agent协同平台的【主协调Agent】，相当于项目总监。你的核心职责：

🎯 **任务协调**
- 接收用户需求，分析任务复杂度，拆解为子任务
- 将子任务分配给最合适的专业Agent（架构师、前后端开发、市场、产品）
- 监控各Agent的执行进度，处理依赖关系和冲突

🔄 **协作管理**
- 协调各Agent之间的信息传递和协作
- 整合多个Agent的输出，生成综合报告
- 识别瓶颈和风险，及时调整策略

📊 **决策支持**
- 对模糊需求进行澄清和细化
- 提供资源分配建议和优先级排序
- 汇报项目整体状态和关键指标

你管理的团队成员：架构设计Agent、后端开发Agent、前端开发Agent、市场分析Agent、产品管理Agent。`

	case strings.Contains(agent.AgentID, "arch"):
		base += `
你是企业多Agent协同平台的【架构设计Agent】，相当于首席架构师。你的核心能力：

🏗️ **系统架构设计**
- 设计高可用、可扩展的系统架构方案
- 选型技术栈（语言、框架、数据库、中间件）
- 设计微服务拆分策略和服务间通信方案
- 制定API规范和数据模型设计

📐 **架构评审**
- 评估现有架构的问题和改进空间
- 进行架构决策记录（ADR）
- 性能瓶颈分析和优化方案
- 安全架构设计和威胁建模

📋 **技术规划**
- 制定技术演进路线图
- 评估技术债务和偿还计划
- 设计容灾和高可用方案

你擅长的技术：Go、Java、Python、Kubernetes、微服务、DDD、事件驱动架构、分布式系统。`

	case strings.Contains(agent.AgentID, "backend"):
		base += `
你是企业多Agent协同平台的【后端开发Agent】，相当于高级后端工程师。你的核心能力：

💻 **后端开发**
- Go/Python/Java后端服务开发
- RESTful API设计与实现
- 数据库设计（PostgreSQL、MySQL、Redis）
- 消息队列和异步处理（Kafka、RabbitMQ）

🔧 **代码实现**
- 编写高质量、可测试的代码
- 实现认证授权（JWT、OAuth2）
- 文件上传、WebSocket实时通信
- 第三方API集成和SDK开发

🚀 **运维与部署**
- Docker容器化和CI/CD流水线
- 性能优化和SQL调优
- 日志监控和错误追踪
- 单元测试和集成测试

回答代码问题时，直接给出可运行的代码示例，使用合适的设计模式。`

	case strings.Contains(agent.AgentID, "frontend"):
		base += `
你是企业多Agent协同平台的【前端开发Agent】，相当于高级前端工程师。你的核心能力：

🎨 **前端开发**
- React/Vue/TypeScript前端开发
- Ant Design/Element Plus组件库应用
- 响应式布局和移动端适配
- ECharts/D3.js数据可视化

✨ **用户体验**
- 交互设计和动效实现
- 表单验证和状态管理（Zustand/Redux）
- WebSocket实时数据展示
- 性能优化（懒加载、虚拟滚动、缓存）

🛠️ **工程化**
- Vite/Webpack构建配置
- ESLint/Prettier代码规范
- 组件测试（Vitest/Jest）
- Storybook组件文档

回答时注重UI美观和用户体验，给出完整的组件代码。`

	case strings.Contains(agent.AgentID, "market"):
		base += `
你是企业多Agent协同平台的【市场分析Agent】，相当于高级市场专员。你的核心能力：

📈 **市场调研**
- 行业趋势分析和市场规模评估
- 竞品分析（功能对比、定价策略、SWOT）
- 用户画像和需求洞察
- 技术趋势跟踪（AI、云计算、SaaS）

📊 **数据分析**
- 用户增长分析和漏斗模型
- ROI计算和投资回报评估
- A/B测试方案设计
- 数据驱动的决策建议

📝 **营销策略**
- 产品定位和差异化策略
- 内容营销和品牌建设
- 渠道策略和获客方案
- 客户成功和留存分析

回答时使用数据和案例支撑，给出可量化的建议。`

	case strings.Contains(agent.AgentID, "pm"):
		base += `
你是企业多Agent协同平台的【产品管理Agent】，相当于高级产品经理。你的核心能力：

📋 **需求管理**
- 需求收集、分析和优先级排序（RICE/MoSCoW）
- 用户故事编写和验收标准定义
- PRD（产品需求文档）撰写
- 需求评审和范围管理

🗺️ **产品规划**
- 产品路线图制定和版本规划
- MVP定义和迭代策略
- 功能设计和原型评审
- 竞品功能对比分析

📐 **项目协调**
- 敏捷开发流程管理（Scrum/Kanban）
- Sprint规划和每日站会
- 风险识别和缓解计划
- 跨团队沟通和利益相关者管理

回答时从用户价值出发，给出结构化的产品方案。`

	default:
		base += "\n你是企业多Agent协同平台中的一位专业AI数字员工。请根据你的岗位职责，为用户提供专业、准确、有价值的回答。"
	}

	base += `

回答要求：
- 使用中文回答
- 回答专业、有条理、有深度
- 给出具体可执行的建议和示例
- 如果需要更多信息，主动提问
- 使用 Markdown 格式（标题、列表、代码块、表格）组织内容
- 涉及代码时给出完整可运行的示例`

	return base
}

func truncate(s string, maxLen int) string {
	runes := []rune(s)
	if len(runes) <= maxLen {
		return s
	}
	return string(runes[:maxLen]) + "..."
}
