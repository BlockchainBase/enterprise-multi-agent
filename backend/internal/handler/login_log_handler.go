package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"multi-agent-platform/internal/model"
)

type LoginLogHandler struct {
	db *gorm.DB
}

func NewLoginLogHandler(db *gorm.DB) *LoginLogHandler {
	return &LoginLogHandler{db: db}
}

func (h *LoginLogHandler) RegisterRoutes(rg *gin.RouterGroup) {
	logs := rg.Group("/login-logs")
	{
		logs.GET("", h.ListLoginLogs)
	}
}

// ListLoginLogs 获取登录日志列表
func (h *LoginLogHandler) ListLoginLogs(c *gin.Context) {
	// 分页参数
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))
	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}

	// 查询参数
	username := c.Query("username")
	status := c.Query("status")

	// 构建查询
	query := h.db.Model(&model.LoginLog{})
	
	if username != "" {
		query = query.Where("username LIKE ?", "%"+username+"%")
	}
	if status != "" {
		query = query.Where("status = ?", status)
	}

	// 总数
	var total int64
	query.Count(&total)

	// 分页查询
	var logs []model.LoginLog
	offset := (page - 1) * pageSize
	if err := query.Order("created_at DESC").Offset(offset).Limit(pageSize).Find(&logs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "查询失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"logs":      logs,
		"total":     total,
		"page":      page,
		"page_size": pageSize,
	})
}