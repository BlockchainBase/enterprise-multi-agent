package handler

import (
	"context"
	"fmt"
	"multi-agent-platform/internal/model"
	"multi-agent-platform/internal/redis"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type AuthHandler struct {
	db     *gorm.DB
	secret string
}

func NewAuthHandler(db *gorm.DB, secret string) *AuthHandler {
	return &AuthHandler{db: db, secret: secret}
}

func (h *AuthHandler) RegisterRoutes(rg *gin.RouterGroup) {
	auth := rg.Group("/auth")
	{
		auth.POST("/login", h.Login)
		auth.POST("/register", h.Register)
		auth.GET("/profile", h.GetProfile)
	}
}

func (h *AuthHandler) Login(c *gin.Context) {
	var req struct {
		Username string `json:"username" binding:"required"`
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		// 记录登录失败日志
		h.recordLoginLog(0, req.Username, c, "failed", "请求参数错误")
		c.JSON(http.StatusBadRequest, gin.H{"error": "请输入用户名和密码"})
		return
	}

	// 限流检查：同一IP 1分钟内最多5次尝试
	ip := c.ClientIP()
	if redis.Client != nil {
		ctx := context.Background()
		key := fmt.Sprintf("login_limit:%s", ip)
		if count, err := redis.IncrWithExpire(ctx, key, time.Minute); err == nil && count > 5 {
			c.JSON(http.StatusTooManyRequests, gin.H{"error": "登录尝试过于频繁，请1分钟后再试"})
			return
		}
	}

	var user model.SysUser
	if err := h.db.Where("username = ?", req.Username).First(&user).Error; err != nil {
		// 记录登录失败日志 - 用户不存在
		h.recordLoginLog(0, req.Username, c, "failed", "用户不存在")
		c.JSON(http.StatusUnauthorized, gin.H{"error": "用户名或密码错误"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		// 记录登录失败日志 - 密码错误
		h.recordLoginLog(user.ID, user.Username, c, "failed", "密码错误")
		c.JSON(http.StatusUnauthorized, gin.H{"error": "用户名或密码错误"})
		return
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"user_id":  user.ID,
		"username": user.Username,
		"role":     user.Role,
		"exp":      time.Now().Add(24 * time.Hour).Unix(),
	})
	tokenStr, err := token.SignedString([]byte(h.secret))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "生成令牌失败"})
		return
	}

	// 记录登录成功日志
	h.recordLoginLog(user.ID, user.Username, c, "success", "")

	c.JSON(http.StatusOK, gin.H{"token": tokenStr, "user": user})
}

func (h *AuthHandler) Register(c *gin.Context) {
	var req struct {
		Username string `json:"username" binding:"required"`
		Password string `json:"password" binding:"required"`
		RealName string `json:"real_name"`
		Phone    string `json:"phone"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "密码加密失败"})
		return
	}

	user := model.SysUser{
		Username: req.Username,
		Password: string(hashed),
		RealName: req.RealName,
		Phone:    req.Phone,
		Role:     "employee",
		Status:   "active",
	}
	if err := h.db.Create(&user).Error; err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "用户名已存在"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"message": "注册成功", "user": user})
}

func (h *AuthHandler) GetProfile(c *gin.Context) {
	userIDVal, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "未认证"})
		return
	}
	userID := uint(userIDVal.(float64))

	var user model.SysUser
	if err := h.db.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"user": user})
}

// recordLoginLog 记录登录日志
func (h *AuthHandler) recordLoginLog(userID uint, username string, c *gin.Context, status, message string) {
	ip := c.ClientIP()
	userAgent := c.Request.UserAgent()

	loginLog := model.LoginLog{
		UserID:    userID,
		Username:  username,
		IP:        ip,
		UserAgent: userAgent,
		Status:    status,
		Message:   message,
	}

	// 异步写入日志，不阻塞登录流程
	go func() {
		if err := h.db.Create(&loginLog).Error; err != nil {
			fmt.Printf("Failed to record login log: %v\n", err)
		}
	}()
}

func HashPassword(password string) string {
	hashed, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		fmt.Printf("Password hash error: %v\n", err)
		return ""
	}
	return string(hashed)
}
