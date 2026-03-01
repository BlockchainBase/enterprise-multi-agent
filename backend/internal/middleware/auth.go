package middleware

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

func AuthMiddleware(secret string) gin.HandlerFunc {
	return func(c *gin.Context) {
		path := c.Request.URL.Path
		// 跳过公开路由
		if path == "/health" ||
			strings.HasPrefix(path, "/api/v1/auth/") ||
			strings.HasPrefix(path, "/api/v1/public/") ||
			strings.HasPrefix(path, "/ws/") {
			c.Next()
			return
		}

		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "未提供认证令牌"})
			c.Abort()
			return
		}

		tokenStr := strings.TrimPrefix(authHeader, "Bearer ")
		token, err := jwt.Parse(tokenStr, func(token *jwt.Token) (interface{}, error) {
			return []byte(secret), nil
		})
		if err != nil || !token.Valid {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "无效的认证令牌"})
			c.Abort()
			return
		}

	if claims, ok := token.Claims.(jwt.MapClaims); ok {
		// 员工user_id 可能是 float64 (JWT解码后) 或 uint
		if userID, exists := claims["user_id"]; exists {
			switch v := userID.(type) {
			case float64:
				c.Set("user_id", uint(v))
			case int:
				c.Set("user_id", uint(v))
			case uint:
				c.Set("user_id", v)
			}
		}
		// 患者patient_id
		if patientID, exists := claims["patient_id"]; exists {
			switch v := patientID.(type) {
			case float64:
				c.Set("patient_id", uint(v))
			case int:
				c.Set("patient_id", uint(v))
			case uint:
				c.Set("patient_id", v)
			}
		}
		// 手机号
		if phone, exists := claims["phone"]; exists {
			if p, ok := phone.(string); ok {
				c.Set("phone", p)
			}
		}
		if role, exists := claims["role"]; exists {
			if r, ok := role.(string); ok {
				c.Set("role", r)
			}
		}
	}
		c.Next()
	}
}
