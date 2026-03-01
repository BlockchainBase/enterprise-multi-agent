package handler

import (
	"multi-agent-platform/internal/model"
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type PublicHandler struct{ db *gorm.DB }

func NewPublicHandler(db *gorm.DB) *PublicHandler { return &PublicHandler{db: db} }

func (h *PublicHandler) RegisterRoutes(rg *gin.RouterGroup) {
	pub := rg.Group("/public")
	{
		pub.GET("/stats", h.GetStats)
		pub.GET("/agents", h.ListAgents)
		pub.GET("/coordinator", h.GetCoordinator)
		pub.GET("/tasks", h.ListTasks)
	}
}

func (h *PublicHandler) GetStats(c *gin.Context) {
	var agentCount, activeCount, taskCount, skillCount, knowledgeCount, mcpCount int64
	h.db.Model(&model.AgentInfo{}).Count(&agentCount)
	h.db.Model(&model.AgentInfo{}).Where("status = ?", "active").Count(&activeCount)
	h.db.Model(&model.CollabTask{}).Count(&taskCount)
	h.db.Model(&model.SkillInfo{}).Count(&skillCount)
	h.db.Model(&model.KnowledgeBase{}).Count(&knowledgeCount)
	h.db.Model(&model.MCPInterface{}).Count(&mcpCount)

	var pendingTasks, runningTasks, completedTasks int64
	h.db.Model(&model.CollabTask{}).Where("status = ?", "pending").Count(&pendingTasks)
	h.db.Model(&model.CollabTask{}).Where("status = ?", "executing").Count(&runningTasks)
	h.db.Model(&model.CollabTask{}).Where("status = ?", "completed").Count(&completedTasks)

	c.JSON(http.StatusOK, gin.H{
		"total_agents":    agentCount,
		"active_agents":   activeCount,
		"total_tasks":     taskCount,
		"pending_tasks":   pendingTasks,
		"running_tasks":   runningTasks,
		"completed_tasks": completedTasks,
		"total_skills":    skillCount,
		"total_knowledge": knowledgeCount,
		"total_mcp":       mcpCount,
	})
}

func (h *PublicHandler) ListAgents(c *gin.Context) {
	var agents []model.AgentInfo
	h.db.Order("created_at DESC").Find(&agents)
	c.JSON(http.StatusOK, gin.H{"data": agents, "total": len(agents)})
}

func (h *PublicHandler) ListTasks(c *gin.Context) {
	var tasks []model.CollabTask
	var total int64
	query := h.db.Model(&model.CollabTask{}).Preload("Agent")
	if status := c.Query("status"); status != "" {
		query = query.Where("status = ?", status)
	}
	query.Count(&total)
	query.Order("created_at DESC").Limit(20).Find(&tasks)
	c.JSON(http.StatusOK, gin.H{"data": tasks, "total": total})
}

func (h *PublicHandler) GetCoordinator(c *gin.Context) {
	var master model.AgentMaster
	if err := h.db.First(&master).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "协调Agent未配置"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"coordinator": master})
}
