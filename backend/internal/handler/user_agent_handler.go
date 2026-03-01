package handler

import (
	"net/http"
	"strconv"

	"multi-agent-platform/internal/model"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type UserAgentHandler struct {
	db *gorm.DB
}

func NewUserAgentHandler(db *gorm.DB) *UserAgentHandler {
	return &UserAgentHandler{db: db}
}

func (h *UserAgentHandler) RegisterRoutes(r *gin.RouterGroup) {
	r.GET("/user-agents", h.List)
	r.GET("/user-agents/me", h.GetMyAgent)
	r.PUT("/user-agents/me", h.UpdateMyAgent)
	r.GET("/user-agents/me/workspace", h.GetMyWorkspace)
	r.PUT("/user-agents/me/workspace", h.UpdateMyWorkspace)
	r.GET("/user-agents/me/memory", h.GetMyMemory)
	r.POST("/user-agents/me/memory", h.AddMyMemory)
	r.GET("/user-agents/me/chat-history", h.GetMyChatHistory)
	r.POST("/user-agents/me/chat-history", h.AddMyChatMessage)
}

// List 获取所有用户的Agent实例（管理员用）
func (h *UserAgentHandler) List(c *gin.Context) {
	var userAgents []model.UserAgent
	if err := h.db.Preload("User").Preload("Template").Find(&userAgents).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": userAgents})
}

// GetMyAgent 获取当前用户的Agent实例
func (h *UserAgentHandler) GetMyAgent(c *gin.Context) {
	userID := c.GetUint("user_id")
	
	var userAgent model.UserAgent
	if err := h.db.Preload("Template").Where("user_id = ?", userID).First(&userAgent).Error; err == gorm.ErrRecordNotFound {
		c.JSON(http.StatusNotFound, gin.H{"error": "您还没有专属Agent，请联系管理员分配岗位"})
		return
	} else if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": userAgent})
}

// UpdateMyAgent 更新当前用户的Agent实例配置
func (h *UserAgentHandler) UpdateMyAgent(c *gin.Context) {
	userID := c.GetUint("user_id")
	
	var req struct {
		Name   string `json:"name"`
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var userAgent model.UserAgent
	if err := h.db.Where("user_id = ?", userID).First(&userAgent).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Agent实例不存在"})
		return
	}

	if req.Name != "" {
		userAgent.Name = req.Name
	}
	if req.Status != "" {
		userAgent.Status = req.Status
	}

	if err := h.db.Save(&userAgent).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": userAgent})
}

// GetMyWorkspace 获取当前用户的工作空间
func (h *UserAgentHandler) GetMyWorkspace(c *gin.Context) {
	userID := c.GetUint("user_id")

	var workspace model.UserWorkspace
	if err := h.db.Where("user_id = ?", userID).First(&workspace).Error; err == gorm.ErrRecordNotFound {
		// 如果不存在，创建一个空的
		workspace = model.UserWorkspace{
			UserID:      userID,
			TaskData:    model.JSON{},
			FileData:    model.JSON{},
			ProcessData: model.JSON{},
		}
		h.db.Create(&workspace)
	} else if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": workspace})
}

// UpdateMyWorkspace 更新当前用户的工作空间
func (h *UserAgentHandler) UpdateMyWorkspace(c *gin.Context) {
	userID := c.GetUint("user_id")

	var req struct {
		TaskData    model.JSON `json:"task_data"`
		FileData    model.JSON `json:"file_data"`
		ProcessData model.JSON `json:"process_data"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var workspace model.UserWorkspace
	if err := h.db.Where("user_id = ?", userID).First(&workspace).Error; err == gorm.ErrRecordNotFound {
		workspace = model.UserWorkspace{
			UserID:      userID,
			TaskData:    req.TaskData,
			FileData:    req.FileData,
			ProcessData: req.ProcessData,
		}
		h.db.Create(&workspace)
	} else if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	} else {
		if req.TaskData != nil {
			workspace.TaskData = req.TaskData
		}
		if req.FileData != nil {
			workspace.FileData = req.FileData
		}
		if req.ProcessData != nil {
			workspace.ProcessData = req.ProcessData
		}
		h.db.Save(&workspace)
	}
	c.JSON(http.StatusOK, gin.H{"data": workspace})
}

// GetMyMemory 获取当前用户的记忆系统
func (h *UserAgentHandler) GetMyMemory(c *gin.Context) {
	userID := c.GetUint("user_id")
	memoryType := c.Query("type")

	query := h.db.Where("user_id = ?", userID)
	if memoryType != "" {
		query = query.Where("memory_type = ?", memoryType)
	}

	var memories []model.UserMemory
	if err := query.Order("created_at DESC").Find(&memories).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": memories})
}

// AddMyMemory 添加记忆
func (h *UserAgentHandler) AddMyMemory(c *gin.Context) {
	userID := c.GetUint("user_id")

	var req struct {
		MemoryType string    `json:"memory_type" binding:"required"`
		Content    string    `json:"content" binding:"required"`
		Metadata   model.JSON `json:"metadata"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	memory := model.UserMemory{
		UserID:     userID,
		MemoryType: req.MemoryType,
		Content:    req.Content,
		Metadata:   req.Metadata,
	}

	if err := h.db.Create(&memory).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"data": memory})
}

// GetMyChatHistory 获取对话历史
func (h *UserAgentHandler) GetMyChatHistory(c *gin.Context) {
	userID := c.GetUint("user_id")
	limit := 50
	if l := c.Query("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil {
			limit = n
		}
	}

	var history []model.UserChatHistory
	if err := h.db.Where("user_id = ?", userID).Order("created_at DESC").Limit(limit).Find(&history).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": history})
}

// AddMyChatMessage 添加对话消息
func (h *UserAgentHandler) AddMyChatMessage(c *gin.Context) {
	userID := c.GetUint("user_id")

	var req struct {
		Role    string `json:"role" binding:"required"`
		Content string `json:"content" binding:"required"`
		AgentID string `json:"agent_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	msg := model.UserChatHistory{
		UserID:  userID,
		Role:    req.Role,
		Content: req.Content,
		AgentID: req.AgentID,
	}

	if err := h.db.Create(&msg).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"data": msg})
}

// CreateUserAgent 创建员工-Agent实例（当用户分配岗位时调用）
// 同时自动创建员工的工作空间和记忆系统
func CreateUserAgent(db *gorm.DB, userID uint, postID uint) error {
	// 1. 获取岗位信息
	var post model.SysPost
	if err := db.First(&post, postID).Error; err != nil {
		return err
	}

	// 2. 获取用户信息
	var user model.SysUser
	if err := db.First(&user, userID).Error; err != nil {
		return err
	}

	// 3. 如果岗位没有绑定Agent，返回
	if post.AgentID == nil || *post.AgentID == "" {
		return nil
	}

	// 4. 获取模板Agent信息
	var templateAgent model.AgentInfo
	if err := db.Where("agent_id = ?", *post.AgentID).First(&templateAgent).Error; err != nil {
		return err
	}

	// 5. 创建/更新员工专属Agent实例
	var existingAgent model.UserAgent
	if err := db.Where("user_id = ?", userID).First(&existingAgent).Error; err == nil {
		// 更新
		existingAgent.AgentTemplateID = *post.AgentID
		existingAgent.Name = user.RealName + "的" + templateAgent.Name
		if err := db.Save(&existingAgent).Error; err != nil {
			return err
		}
	} else if err == gorm.ErrRecordNotFound {
		// 创建
		userAgent := model.UserAgent{
			UserID:          userID,
			AgentTemplateID: *post.AgentID,
			Name:            user.RealName + "的" + templateAgent.Name,
			Status:          "active",
		}
		if err := db.Create(&userAgent).Error; err != nil {
			return err
		}
	} else {
		return err
	}

	// 6. 创建工作空间（幂等操作）
	var existingWS model.UserWorkspace
	if err := db.Where("user_id = ?", userID).First(&existingWS).Error; err == gorm.ErrRecordNotFound {
		workspace := model.UserWorkspace{
			UserID:      userID,
			TaskData:    model.JSON{},
			FileData:    model.JSON{},
			ProcessData: model.JSON{},
		}
		if err := db.Create(&workspace).Error; err != nil {
			return err
		}
	}

	// 7. 创建欢迎记忆（幂等操作）
	welcomeContent := "欢迎使用" + templateAgent.Name + "，我是您的专属AI助手！"
	var existingMem model.UserMemory
	if err := db.Where("user_id = ? AND memory_type = ?", userID, "welcome").First(&existingMem).Error; err == gorm.ErrRecordNotFound {
		memory := model.UserMemory{
			UserID:     userID,
			MemoryType: "welcome",
			Content:    welcomeContent,
			Metadata:   model.JSON{},
		}
		if err := db.Create(&memory).Error; err != nil {
			return err
		}
	}

	return nil
}
