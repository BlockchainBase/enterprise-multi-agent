package handler

import (
	"fmt"
	"multi-agent-platform/internal/llm"
	"multi-agent-platform/internal/model"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type SettingsHandler struct {
	db  *gorm.DB
	llm *llm.Client
}

func NewSettingsHandler(db *gorm.DB, llmClient *llm.Client) *SettingsHandler {
	return &SettingsHandler{db: db, llm: llmClient}
}

func (h *SettingsHandler) RegisterRoutes(rg *gin.RouterGroup) {
	s := rg.Group("/settings")
	{
		s.GET("/llm", h.GetLLMConfig)
		s.PUT("/llm", h.UpdateLLMConfig)
		s.POST("/llm/test", h.TestLLMConnection)
	}
}

func (h *SettingsHandler) GetLLMConfig(c *gin.Context) {
	apiKey, baseURL, modelName, temperature, maxTokens := h.llm.GetConfig()
	c.JSON(http.StatusOK, gin.H{
		"api_key":     apiKey,
		"base_url":    baseURL,
		"model":       modelName,
		"temperature": temperature,
		"max_tokens":  maxTokens,
		"configured":  h.llm.IsConfigured(),
	})
}

type updateLLMRequest struct {
	APIKey      string  `json:"api_key"`
	BaseURL     string  `json:"base_url"`
	Model       string  `json:"model"`
	Temperature float64 `json:"temperature"`
	MaxTokens   int     `json:"max_tokens"`
}

func (h *SettingsHandler) UpdateLLMConfig(c *gin.Context) {
	var req updateLLMRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误"})
		return
	}

	// 保存到数据库
	configPairs := map[string]string{
		"llm_api_key":     req.APIKey,
		"llm_base_url":    req.BaseURL,
		"llm_model":       req.Model,
		"llm_temperature": fmt.Sprintf("%.2f", req.Temperature),
		"llm_max_tokens":  strconv.Itoa(req.MaxTokens),
	}

	for key, value := range configPairs {
		if value == "" || (key == "llm_api_key" && containsMask(value)) {
			continue
		}
		h.db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "key"}},
			DoUpdates: clause.AssignmentColumns([]string{"value", "updated_at"}),
		}).Create(&model.SystemConfig{Key: key, Value: value})
	}

	// 动态更新运行中的LLM客户端
	h.llm.UpdateConfig(req.APIKey, req.BaseURL, req.Model, req.Temperature, req.MaxTokens)

	c.JSON(http.StatusOK, gin.H{"message": "大模型配置已保存"})
}

func (h *SettingsHandler) TestLLMConnection(c *gin.Context) {
	if !h.llm.IsConfigured() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请先配置大模型 API Key"})
		return
	}

	reply, err := h.llm.Chat([]llm.Message{
		{Role: "system", Content: "你是一个测试助手。请用一句话回复。"},
		{Role: "user", Content: "请回复「连接成功」并用一句话简短介绍你自己。"},
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("连接失败: %v", err)})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"reply": reply,
		"model": h.llm.GetModel(),
	})
}

func containsMask(s string) bool {
	for _, c := range s {
		if c == '*' {
			return true
		}
	}
	return false
}
