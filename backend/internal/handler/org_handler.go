package handler

import (
	"multi-agent-platform/internal/model"
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type OrgHandler struct{ db *gorm.DB }

func NewOrgHandler(db *gorm.DB) *OrgHandler { return &OrgHandler{db: db} }

func (h *OrgHandler) RegisterRoutes(rg *gin.RouterGroup) {
	org := rg.Group("/org")
	{
		org.GET("/tree", h.ListOrgs)
		org.POST("", h.CreateOrg)
		org.GET("/posts", h.ListPosts)
		org.POST("/posts", h.CreatePost)
		org.POST("/posts/:id/bind-agent", h.BindAgent)
	}
}

func (h *OrgHandler) ListOrgs(c *gin.Context) {
	var orgs []model.SysOrg
	h.db.Where("parent_id IS NULL").
		Preload("Children", func(db *gorm.DB) *gorm.DB { return db.Order("sort_order") }).
		Preload("Children.Children", func(db *gorm.DB) *gorm.DB { return db.Order("sort_order") }).
		Preload("Children.Children.Children", func(db *gorm.DB) *gorm.DB { return db.Order("sort_order") }).
		Order("sort_order").Find(&orgs)
	c.JSON(http.StatusOK, gin.H{"data": orgs})
}

func (h *OrgHandler) CreateOrg(c *gin.Context) {
	var org model.SysOrg
	if err := c.ShouldBindJSON(&org); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	if err := h.db.Create(&org).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建部门失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"org": org})
}

func (h *OrgHandler) ListPosts(c *gin.Context) {
	var posts []model.SysPost
	query := h.db.Preload("Org").Preload("Agent")
	if orgID := c.Query("org_id"); orgID != "" {
		query = query.Where("org_id = ?", orgID)
	}
	query.Find(&posts)
	c.JSON(http.StatusOK, gin.H{"data": posts})
}

func (h *OrgHandler) CreatePost(c *gin.Context) {
	var post model.SysPost
	if err := c.ShouldBindJSON(&post); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	if err := h.db.Create(&post).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建岗位失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"post": post})
}

func (h *OrgHandler) BindAgent(c *gin.Context) {
	postID := c.Param("id")
	var req struct { AgentID string `json:"agent_id" binding:"required"` }
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	h.db.Model(&model.SysPost{}).Where("id = ?", postID).Update("agent_id", req.AgentID)
	c.JSON(http.StatusOK, gin.H{"message": "绑定成功"})
}
