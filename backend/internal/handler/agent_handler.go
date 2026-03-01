package handler

import (
	"fmt"
	"multi-agent-platform/internal/model"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type AgentHandler struct{ db *gorm.DB }

func NewAgentHandler(db *gorm.DB) *AgentHandler {
	return &AgentHandler{db: db}
}

func (h *AgentHandler) RegisterRoutes(rg *gin.RouterGroup) {
	ag := rg.Group("/agents")
	{
		ag.POST("", h.CreateAgent)
		ag.GET("", h.ListAgents)
		ag.GET("/:id", h.GetAgent)
		ag.PUT("/:id", h.UpdateAgent)
		ag.DELETE("/:id", h.DeleteAgent)
		ag.POST("/:id/restart", h.RestartAgent)
		ag.POST("/:id/start", h.StartAgent)
		ag.POST("/:id/stop", h.StopAgent)
		ag.GET("/:id/workspace", h.GetWorkspace)
		ag.GET("/:id/memory", h.GetMemories)
		ag.POST("/:id/memory", h.AddMemory)
		ag.GET("/:id/identity", h.GetIdentity)
		ag.GET("/:id/os", h.GetOS)
	}
}

func (h *AgentHandler) CreateAgent(c *gin.Context) {
	var req struct {
		Name        string `json:"name" binding:"required"`
		Description string `json:"description"`
		AgentType   string `json:"agent_type"`
		PostID      *uint  `json:"post_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	agentID := fmt.Sprintf("ag_%s", uuid.New().String()[:8])
	agentType := req.AgentType
	if agentType == "" {
		agentType = "professional"
	}

	agent := model.AgentInfo{
		AgentID:     agentID,
		Name:        req.Name,
		Description: req.Description,
		AgentType:   agentType,
		PostID:      req.PostID,
		Status:      "active",
	}

	err := h.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&agent).Error; err != nil {
			return err
		}
		// 自动创建四组件
		workspace := model.AgentWorkspace{AgentID: agentID, TaskData: model.JSON{}, FileData: model.JSON{}, ProcessData: model.JSON{}}
		if err := tx.Create(&workspace).Error; err != nil {
			return err
		}
		memory := model.AgentMemory{AgentID: agentID, MemoryType: "long_term", Content: "Agent初始化完成", Metadata: model.JSON{"type": "system"}}
		if err := tx.Create(&memory).Error; err != nil {
			return err
		}
		identity := model.AgentIdentity{AgentID: agentID, Permissions: model.JSON{"level": "standard"}, AccessScope: model.JSON{"scope": "department"}, SecurityPolicy: model.JSON{"policy": "default"}}
		if err := tx.Create(&identity).Error; err != nil {
			return err
		}
		agentOS := model.AgentOS{AgentID: agentID, ToolList: model.JSON{}, ExecutionLog: model.JSON{}, RunStatus: "idle"}
		if err := tx.Create(&agentOS).Error; err != nil {
			return err
		}
		// 创建协同等级
		collabLevel := model.CollabLevel{AgentID: agentID, CurrentLevel: "L2"}
		return tx.Create(&collabLevel).Error
	})

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建Agent失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "Agent创建成功", "agent": agent})
}

func (h *AgentHandler) ListAgents(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))
	var agents []model.AgentInfo
	var total int64

	query := h.db.Model(&model.AgentInfo{})
	if agentType := c.Query("agent_type"); agentType != "" {
		query = query.Where("agent_type = ?", agentType)
	}
	if status := c.Query("status"); status != "" {
		query = query.Where("status = ?", status)
	}

	query.Count(&total)
	query.Offset((page - 1) * pageSize).Limit(pageSize).Order("created_at DESC").Find(&agents)

	c.JSON(http.StatusOK, gin.H{"data": agents, "total": total, "page": page, "page_size": pageSize})
}

func (h *AgentHandler) GetAgent(c *gin.Context) {
	agentID := c.Param("id")
	var agent model.AgentInfo
	if err := h.db.Where("agent_id = ?", agentID).
		Preload("Workspace").Preload("Identity").Preload("OS").
		Preload("Memory", func(db *gorm.DB) *gorm.DB { return db.Order("created_at DESC").Limit(20) }).
		First(&agent).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Agent不存在"})
		return
	}

	var collabLevel model.CollabLevel
	h.db.Where("agent_id = ?", agentID).First(&collabLevel)

	c.JSON(http.StatusOK, gin.H{"agent": agent, "collab_level": collabLevel})
}

func (h *AgentHandler) UpdateAgent(c *gin.Context) {
	agentID := c.Param("id")
	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		Status      string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	updates := map[string]interface{}{}
	if req.Name != "" { updates["name"] = req.Name }
	if req.Description != "" { updates["description"] = req.Description }
	if req.Status != "" { updates["status"] = req.Status }

	if err := h.db.Model(&model.AgentInfo{}).Where("agent_id = ?", agentID).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

func (h *AgentHandler) DeleteAgent(c *gin.Context) {
	agentID := c.Param("id")
	h.db.Where("agent_id = ?", agentID).Delete(&model.AgentWorkspace{})
	h.db.Where("agent_id = ?", agentID).Delete(&model.AgentMemory{})
	h.db.Where("agent_id = ?", agentID).Delete(&model.AgentIdentity{})
	h.db.Where("agent_id = ?", agentID).Delete(&model.AgentOS{})
	h.db.Where("agent_id = ?", agentID).Delete(&model.CollabLevel{})
	h.db.Where("agent_id = ?", agentID).Delete(&model.AgentInfo{})
	c.JSON(http.StatusOK, gin.H{"message": "Agent已删除"})
}

func (h *AgentHandler) RestartAgent(c *gin.Context) {
	agentID := c.Param("id")
	h.db.Model(&model.AgentOS{}).Where("agent_id = ?", agentID).Update("run_status", "restarting")
	time.Sleep(500 * time.Millisecond)
	h.db.Model(&model.AgentOS{}).Where("agent_id = ?", agentID).Update("run_status", "running")
	h.db.Model(&model.AgentInfo{}).Where("agent_id = ?", agentID).Update("status", "active")
	c.JSON(http.StatusOK, gin.H{"message": "Agent已重启"})
}

func (h *AgentHandler) GetWorkspace(c *gin.Context) {
	agentID := c.Param("id")
	var ws model.AgentWorkspace
	if err := h.db.Where("agent_id = ?", agentID).First(&ws).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "工作空间不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"workspace": ws})
}

func (h *AgentHandler) GetMemories(c *gin.Context) {
	agentID := c.Param("id")
	var memories []model.AgentMemory
	h.db.Where("agent_id = ?", agentID).Order("created_at DESC").Limit(50).Find(&memories)
	c.JSON(http.StatusOK, gin.H{"memories": memories})
}

func (h *AgentHandler) StartAgent(c *gin.Context) {
	agentID := c.Param("id")
	h.db.Model(&model.AgentOS{}).Where("agent_id = ?", agentID).Update("run_status", "running")
	h.db.Model(&model.AgentInfo{}).Where("agent_id = ?", agentID).Update("status", "active")
	c.JSON(http.StatusOK, gin.H{"message": "Agent已启动"})
}

func (h *AgentHandler) StopAgent(c *gin.Context) {
	agentID := c.Param("id")
	h.db.Model(&model.AgentOS{}).Where("agent_id = ?", agentID).Update("run_status", "idle")
	h.db.Model(&model.AgentInfo{}).Where("agent_id = ?", agentID).Update("status", "inactive")
	c.JSON(http.StatusOK, gin.H{"message": "Agent已停止"})
}

func (h *AgentHandler) GetIdentity(c *gin.Context) {
	agentID := c.Param("id")
	var identity model.AgentIdentity
	if err := h.db.Where("agent_id = ?", agentID).First(&identity).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "身份信息不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"identity": identity})
}

func (h *AgentHandler) GetOS(c *gin.Context) {
	agentID := c.Param("id")
	var agentOS model.AgentOS
	if err := h.db.Where("agent_id = ?", agentID).First(&agentOS).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "操作系统信息不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"os": agentOS})
}

func (h *AgentHandler) AddMemory(c *gin.Context) {
	agentID := c.Param("id")
	var req struct {
		MemoryType string `json:"memory_type" binding:"required"`
		Content    string `json:"content" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	memory := model.AgentMemory{AgentID: agentID, MemoryType: req.MemoryType, Content: req.Content, Metadata: model.JSON{}}
	if err := h.db.Create(&memory).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "添加记忆失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"memory": memory})
}
