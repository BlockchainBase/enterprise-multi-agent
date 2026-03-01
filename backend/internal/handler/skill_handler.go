package handler

import (
	"multi-agent-platform/internal/model"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type SkillHandler struct{ db *gorm.DB }

func NewSkillHandler(db *gorm.DB) *SkillHandler { return &SkillHandler{db: db} }

func (h *SkillHandler) RegisterRoutes(rg *gin.RouterGroup) {
	rg.GET("/skills", h.ListSkills)
	rg.POST("/skills", h.CreateSkill)
	rg.GET("/skills/:id", h.GetSkill)
	rg.PUT("/skills/:id", h.UpdateSkill)
	rg.DELETE("/skills/:id", h.DeleteSkill)

	rg.GET("/knowledge", h.ListKnowledge)
	rg.POST("/knowledge", h.CreateKnowledge)
	rg.GET("/knowledge/:id", h.GetKnowledge)
	rg.PUT("/knowledge/:id", h.UpdateKnowledge)
	rg.DELETE("/knowledge/:id", h.DeleteKnowledge)

	rg.GET("/mcp", h.ListMCP)
	rg.POST("/mcp", h.CreateMCP)
	rg.GET("/mcp/:id", h.GetMCP)
	rg.PUT("/mcp/:id", h.UpdateMCP)
	rg.DELETE("/mcp/:id", h.DeleteMCP)
}

// ==================== Skills ====================

func (h *SkillHandler) ListSkills(c *gin.Context) {
	var skills []model.SkillInfo
	query := h.db.Model(&model.SkillInfo{})
	if skillType := c.Query("type"); skillType != "" {
		query = query.Where("skill_type = ?", skillType)
	}
	query.Order("created_at DESC").Find(&skills)
	c.JSON(http.StatusOK, gin.H{"data": skills, "total": len(skills)})
}

func (h *SkillHandler) CreateSkill(c *gin.Context) {
	var skill model.SkillInfo
	if err := c.ShouldBindJSON(&skill); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	if err := h.db.Create(&skill).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建技能失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"skill": skill})
}

func (h *SkillHandler) GetSkill(c *gin.Context) {
	id := c.Param("id")
	var skill model.SkillInfo
	if err := h.db.First(&skill, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "技能不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"skill": skill})
}

func (h *SkillHandler) UpdateSkill(c *gin.Context) {
	id := c.Param("id")
	var req map[string]interface{}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	if err := h.db.Model(&model.SkillInfo{}).Where("id = ?", id).Updates(req).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

func (h *SkillHandler) DeleteSkill(c *gin.Context) {
	id := c.Param("id")
	if err := h.db.Delete(&model.SkillInfo{}, id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "已删除"})
}

// ==================== Knowledge ====================

func (h *SkillHandler) ListKnowledge(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "50"))
	var items []model.KnowledgeBase
	var total int64
	query := h.db.Model(&model.KnowledgeBase{})
	if cat := c.Query("category"); cat != "" {
		query = query.Where("category = ?", cat)
	}
	query.Count(&total)
	query.Offset((page - 1) * pageSize).Limit(pageSize).Order("created_at DESC").Find(&items)
	c.JSON(http.StatusOK, gin.H{"data": items, "total": total})
}

func (h *SkillHandler) CreateKnowledge(c *gin.Context) {
	var item model.KnowledgeBase
	if err := c.ShouldBindJSON(&item); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	if err := h.db.Create(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建知识条目失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"knowledge": item})
}

func (h *SkillHandler) GetKnowledge(c *gin.Context) {
	id := c.Param("id")
	var item model.KnowledgeBase
	if err := h.db.First(&item, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "知识条目不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"knowledge": item})
}

func (h *SkillHandler) UpdateKnowledge(c *gin.Context) {
	id := c.Param("id")
	var req map[string]interface{}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	if err := h.db.Model(&model.KnowledgeBase{}).Where("id = ?", id).Updates(req).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

func (h *SkillHandler) DeleteKnowledge(c *gin.Context) {
	id := c.Param("id")
	if err := h.db.Delete(&model.KnowledgeBase{}, id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "已删除"})
}

// ==================== MCP ====================

func (h *SkillHandler) ListMCP(c *gin.Context) {
	var items []model.MCPInterface
	h.db.Order("created_at DESC").Find(&items)
	c.JSON(http.StatusOK, gin.H{"data": items, "total": len(items)})
}

func (h *SkillHandler) CreateMCP(c *gin.Context) {
	var item model.MCPInterface
	if err := c.ShouldBindJSON(&item); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	if err := h.db.Create(&item).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建MCP接口失败"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"interface": item})
}

func (h *SkillHandler) GetMCP(c *gin.Context) {
	id := c.Param("id")
	var item model.MCPInterface
	if err := h.db.First(&item, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "MCP接口不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"interface": item})
}

func (h *SkillHandler) UpdateMCP(c *gin.Context) {
	id := c.Param("id")
	var req map[string]interface{}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}
	if err := h.db.Model(&model.MCPInterface{}).Where("id = ?", id).Updates(req).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "更新成功"})
}

func (h *SkillHandler) DeleteMCP(c *gin.Context) {
	id := c.Param("id")
	if err := h.db.Delete(&model.MCPInterface{}, id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除失败"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "已删除"})
}
