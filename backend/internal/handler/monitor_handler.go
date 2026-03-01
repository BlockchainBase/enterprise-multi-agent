package handler

import (
	"multi-agent-platform/internal/model"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type MonitorHandler struct{ db *gorm.DB }

func NewMonitorHandler(db *gorm.DB) *MonitorHandler { return &MonitorHandler{db: db} }

func (h *MonitorHandler) RegisterRoutes(rg *gin.RouterGroup) {
	mon := rg.Group("/monitor")
	{
		mon.GET("/dashboard", h.Dashboard)
		mon.GET("/logs", h.QueryLogs)
		mon.GET("/logs/export", h.ExportLogs)
		mon.GET("/alerts", h.GetAlerts)
	}
}

func (h *MonitorHandler) Dashboard(c *gin.Context) {
	type AgentState struct {
		Status string `json:"status"`
		Count  int64  `json:"count"`
	}
	var states []AgentState
	h.db.Model(&model.AgentInfo{}).Select("status, count(*) as count").Group("status").Scan(&states)

	type TaskState struct {
		Status string `json:"status"`
		Count  int64  `json:"count"`
	}
	var taskStates []TaskState
	h.db.Model(&model.CollabTask{}).Select("status, count(*) as count").Group("status").Scan(&taskStates)

	c.JSON(http.StatusOK, gin.H{"agent_states": states, "task_states": taskStates})
}

func (h *MonitorHandler) QueryLogs(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "50"))
	var logs []model.AgentRunLog
	var total int64
	query := h.db.Model(&model.AgentRunLog{})
	if agentID := c.Query("agent_id"); agentID != "" {
		query = query.Where("agent_id = ?", agentID)
	}
	if level := c.Query("level"); level != "" {
		query = query.Where("level = ?", level)
	}
	query.Count(&total)
	query.Offset((page-1)*pageSize).Limit(pageSize).Order("created_at DESC").Find(&logs)
	c.JSON(http.StatusOK, gin.H{"data": logs, "total": total, "page": page, "page_size": pageSize})
}

func (h *MonitorHandler) ExportLogs(c *gin.Context) {
	var logs []model.AgentRunLog
	query := h.db.Model(&model.AgentRunLog{})
	if agentID := c.Query("agent_id"); agentID != "" {
		query = query.Where("agent_id = ?", agentID)
	}
	if level := c.Query("level"); level != "" {
		query = query.Where("level = ?", level)
	}
	query.Order("created_at DESC").Limit(1000).Find(&logs)
	c.JSON(http.StatusOK, gin.H{"data": logs, "total": len(logs)})
}

func (h *MonitorHandler) GetAlerts(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": []interface{}{}})
}

