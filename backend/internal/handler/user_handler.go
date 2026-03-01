package handler

import (
	"log"
	"multi-agent-platform/internal/model"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type UserHandler struct {
	db *gorm.DB
}

func NewUserHandler(db *gorm.DB) *UserHandler {
	return &UserHandler{db: db}
}

func (h *UserHandler) RegisterRoutes(rg *gin.RouterGroup) {
	users := rg.Group("/users")
	{
		users.GET("", h.ListUsers)
		users.GET("/:id", h.GetUser)
		users.POST("", h.CreateUser)
		users.PUT("/:id", h.UpdateUser)
		users.DELETE("/:id", h.DeleteUser)
		users.PUT("/:id/status", h.UpdateUserStatus)
		users.POST("/:id/reset-password", h.ResetPassword)
	}
}

// ListUsers 获取用户列表
func (h *UserHandler) ListUsers(c *gin.Context) {
	var users []model.SysUser
	var total int64

	query := h.db.Model(&model.SysUser{})

	// 支持的过滤条件
	if username := c.Query("username"); username != "" {
		query = query.Where("username LIKE ?", "%"+username+"%")
	}
	if realName := c.Query("real_name"); realName != "" {
		query = query.Where("real_name LIKE ?", "%"+realName+"%")
	}
	if role := c.Query("role"); role != "" {
		query = query.Where("role = ?", role)
	}
	if status := c.Query("status"); status != "" {
		query = query.Where("status = ?", status)
	}
	if orgID := c.Query("org_id"); orgID != "" {
		query = query.Where("org_id = ?", orgID)
	}

	query.Count(&total)

	// 分页
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("page_size", "20"))
	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}

	offset := (page - 1) * pageSize
	query.Offset(offset).Limit(pageSize).Order("created_at DESC").Find(&users)

	// 预加载关联
	for i := range users {
		if users[i].OrgID != nil {
			var org model.SysOrg
			if err := h.db.First(&org, *users[i].OrgID).Error; err == nil {
				users[i].Org = &org
			}
		}
		if users[i].PostID != nil {
			var post model.SysPost
			if err := h.db.First(&post, *users[i].PostID).Error; err == nil {
				users[i].Post = &post
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  users,
		"total": total,
		"page":  page,
		"size":  pageSize,
	})
}

// GetUser 获取单个用户
func (h *UserHandler) GetUser(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户ID"})
		return
	}

	var user model.SysUser
	if err := h.db.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	// 预加载关联
	if user.OrgID != nil {
		var org model.SysOrg
		if err := h.db.First(&org, *user.OrgID).Error; err == nil {
			user.Org = &org
		}
	}
	if user.PostID != nil {
		var post model.SysPost
		if err := h.db.First(&post, *user.PostID).Error; err == nil {
			user.Post = &post
		}
	}

	c.JSON(http.StatusOK, gin.H{"user": user})
}

// CreateUser 创建用户
func (h *UserHandler) CreateUser(c *gin.Context) {
	// 权限检查：只有admin可以创建用户
	if !h.hasAdminRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "只有管理员可以创建用户"})
		return
	}

	var req struct {
		Username string  `json:"username" binding:"required"`
		Password string  `json:"password" binding:"required,min=6"`
		Phone    string  `json:"phone"`
		RealName string  `json:"real_name"`
		OrgID    *uint   `json:"org_id"`
		PostID   *uint   `json:"post_id"`
		Role     string  `json:"role"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// 验证组织ID是否存在
	if req.OrgID != nil {
		var count int64
		h.db.Model(&model.SysOrg{}).Where("id = ?", *req.OrgID).Count(&count)
		if count == 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "组织不存在"})
			return
		}
	}

	// 验证岗位ID是否存在
	if req.PostID != nil {
		var count int64
		h.db.Model(&model.SysPost{}).Where("id = ?", *req.PostID).Count(&count)
		if count == 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "岗位不存在"})
			return
		}
	}

	// 检查用户名是否已存在
	var count int64
	h.db.Model(&model.SysUser{}).Where("username = ?", req.Username).Count(&count)
	if count > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "用户名已存在"})
		return
	}

	// 加密密码
	hashed, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "密码加密失败"})
		return
	}

	role := req.Role
	if role == "" {
		role = "user"
	}

	user := model.SysUser{
		Username: req.Username,
		Password: string(hashed),
		Phone:    req.Phone,
		RealName: req.RealName,
		OrgID:    req.OrgID,
		PostID:   req.PostID,
		Role:     role,
		Status:   "active",
	}

	if err := h.db.Create(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "创建用户失败"})
		return
	}

	// 如果创建时分配了岗位，自动创建员工-Agent实例
	if req.PostID != nil && *req.PostID != 0 {
		if err := CreateUserAgent(h.db, user.ID, *req.PostID); err != nil {
			log.Printf("创建用户Agent实例失败: %v", err)
		}
	}

	c.JSON(http.StatusCreated, gin.H{"message": "用户创建成功", "user": user})
}

// UpdateUser 更新用户
// UpdateUser 更新用户
func (h *UserHandler) UpdateUser(c *gin.Context) {
	// 权限检查：只有admin可以更新用户
	if !h.hasAdminRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "只有管理员可以更新用户"})
		return
	}
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户ID"})
		return
	}

	var user model.SysUser
	if err := h.db.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	var req struct {
		Phone    string `json:"phone"`
		RealName string `json:"real_name"`
		OrgID    *uint  `json:"org_id"`
		PostID   *uint  `json:"post_id"`
		Role     string `json:"role"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	updates := make(map[string]interface{})
	if req.Phone != "" {
		updates["phone"] = req.Phone
	}
	if req.RealName != "" {
		updates["real_name"] = req.RealName
	}
	if req.OrgID != nil {
		updates["org_id"] = *req.OrgID
	}
	if req.PostID != nil {
		updates["post_id"] = *req.PostID
	}
	if req.Role != "" {
		updates["role"] = req.Role
	}

	if err := h.db.Model(&user).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新用户失败"})
		return
	}

	// 如果岗位发生变化，自动创建/更新员工-Agent实例
	if req.PostID != nil && *req.PostID != 0 {
		if err := CreateUserAgent(h.db, user.ID, *req.PostID); err != nil {
			// 记录错误但不影响主流程
			log.Printf("创建用户Agent实例失败: %v", err)
		}
	}

	h.db.First(&user, id)
	c.JSON(http.StatusOK, gin.H{"message": "用户更新成功", "user": user})
}

// DeleteUser 删除用户
// hasAdminRole 检查当前用户是否有admin角色
func (h *UserHandler) hasAdminRole(c *gin.Context) bool {
	if role, exists := c.Get("role"); exists {
		if r, ok := role.(string); ok && r == "admin" {
			return true
		}
	}
	return false
}

// DeleteUser 删除用户
func (h *UserHandler) DeleteUser(c *gin.Context) {
	// 权限检查：只有admin可以删除用户
	if !h.hasAdminRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "只有管理员可以删除用户"})
		return
	}
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户ID"})
		return
	}

	var user model.SysUser
	if err := h.db.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	// 不能删除admin用户
	if user.Username == "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "不能删除管理员账号"})
		return
	}

	if err := h.db.Delete(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "删除用户失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "用户删除成功"})
}

// UpdateUserStatus 更新用户状态
// UpdateUserStatus 更新用户状态
func (h *UserHandler) UpdateUserStatus(c *gin.Context) {
	// 权限检查
	if !h.hasAdminRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "只有管理员可以更新用户状态"})
		return
	}
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户ID"})
		return
	}

	var user model.SysUser
	if err := h.db.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	var req struct {
		Status string `json:"status" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Status != "active" && req.Status != "inactive" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "状态必须是 active 或 inactive"})
		return
	}

	// 不能禁用admin用户
	if user.Username == "admin" && req.Status == "inactive" {
		c.JSON(http.StatusForbidden, gin.H{"error": "不能禁用管理员账号"})
		return
	}

	if err := h.db.Model(&user).Update("status", req.Status).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "更新状态失败"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "状态更新成功"})
}

// ResetPassword 重置密码
// ResetPassword 重置密码
func (h *UserHandler) ResetPassword(c *gin.Context) {
	// 权限检查
	if !h.hasAdminRole(c) {
		c.JSON(http.StatusForbidden, gin.H{"error": "只有管理员可以重置密码"})
		return
	}
	id, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "无效的用户ID"})
		return
	}

	var user model.SysUser
	if err := h.db.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	var req struct {
		NewPassword string `json:"new_password" binding:"required,min=6"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// 加密新密码
	hashed, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "密码加密失败"})
		return
	}

	if err := h.db.Model(&user).Update("password", string(hashed)).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "重置密码失败"})
		return
	}

	// 记录操作日志
	logEntry := model.OperateLog{
		UserID:  getCurrentUserID(c),
		Action:  "reset_password",
		Target:  "user:" + user.Username,
		Detail:  "重置用户密码",
		IP:      c.ClientIP(),
	}
	h.db.Create(&logEntry)

	c.JSON(http.StatusOK, gin.H{"message": "密码重置成功"})
}

// 获取当前用户ID（从context中）
func getCurrentUserID(c *gin.Context) uint {
	if uid, exists := c.Get("user_id"); exists {
		if id, ok := uid.(uint); ok {
			return id
		}
	}
	return 0
}
