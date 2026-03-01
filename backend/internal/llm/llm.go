package llm

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"
)

// Message 聊天消息
type Message struct {
	Role             string `json:"role"`
	Content          string `json:"content"`
	ReasoningContent string `json:"reasoning_content,omitempty"`
}

type chatRequest struct {
	Model       string    `json:"model"`
	Messages    []Message `json:"messages"`
	Temperature float64   `json:"temperature"`
	MaxTokens   int       `json:"max_tokens,omitempty"`
	Stream      bool      `json:"stream"`
}

type chatResponse struct {
	Choices []struct {
		Message Message `json:"message"`
	} `json:"choices"`
	Error *apiError `json:"error,omitempty"`
}

type apiError struct {
	Message string `json:"message"`
	Type    string `json:"type"`
	Code    string `json:"code"`
}

// Client LLM客户端
type Client struct {
	mu          sync.RWMutex
	apiKey      string
	baseURL     string
	model       string
	temperature float64
	maxTokens   int
	httpClient  *http.Client
}

// NewClient 创建LLM客户端
func NewClient(apiKey, baseURL, model string, temperature float64, maxTokens int) *Client {
	if baseURL == "" {
		baseURL = "https://api.openai.com/v1"
	}
	if model == "" {
		model = "gpt-4o"
	}
	if temperature <= 0 {
		temperature = 0.7
	}
	if maxTokens <= 0 {
		maxTokens = 2048
	}
	return &Client{
		apiKey:      apiKey,
		baseURL:     strings.TrimRight(baseURL, "/"),
		model:       model,
		temperature: temperature,
		maxTokens:   maxTokens,
		httpClient:  &http.Client{Timeout: 120 * time.Second},
	}
}

// IsConfigured 检查是否已配置API Key
func (c *Client) IsConfigured() bool {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.apiKey != ""
}

// GetModel 获取当前模型名
func (c *Client) GetModel() string {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.model
}

// GetConfig 获取当前配置
func (c *Client) GetConfig() (apiKey, baseURL, model string, temperature float64, maxTokens int) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	// API Key只返回掩码
	masked := ""
	if c.apiKey != "" {
		if len(c.apiKey) > 8 {
			masked = c.apiKey[:4] + "****" + c.apiKey[len(c.apiKey)-4:]
		} else {
			masked = "****"
		}
	}
	return masked, c.baseURL, c.model, c.temperature, c.maxTokens
}

// UpdateConfig 动态更新配置（线程安全）
func (c *Client) UpdateConfig(apiKey, baseURL, model string, temperature float64, maxTokens int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if apiKey != "" && !strings.Contains(apiKey, "****") {
		c.apiKey = apiKey
	}
	if baseURL != "" {
		c.baseURL = strings.TrimRight(baseURL, "/")
	}
	if model != "" {
		c.model = model
	}
	if temperature > 0 {
		c.temperature = temperature
	}
	if maxTokens > 0 {
		c.maxTokens = maxTokens
	}
}

// Chat 发送聊天请求并返回回复
func (c *Client) Chat(messages []Message) (string, error) {
	c.mu.RLock()
	apiKey := c.apiKey
	baseURL := c.baseURL
	model := c.model
	temp := c.temperature
	maxTok := c.maxTokens
	c.mu.RUnlock()

	if apiKey == "" {
		return "", fmt.Errorf("LLM API Key 未配置")
	}

	reqBody := chatRequest{
		Model:       model,
		Messages:    messages,
		Temperature: temp,
		MaxTokens:   maxTok,
		Stream:      false,
	}

	jsonData, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("序列化请求失败: %w", err)
	}

	endpoint := baseURL + "/chat/completions"
	req, err := http.NewRequest("POST", endpoint, bytes.NewBuffer(jsonData))
	if err != nil {
		return "", fmt.Errorf("创建请求失败: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+apiKey)
	if strings.Contains(baseURL, "kimi.com/coding") {
		req.Header.Set("User-Agent", "claude-code/1.0")
		req.Header.Set("x-client-name", "claude-code")
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("请求LLM服务失败: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", fmt.Errorf("读取响应失败: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		var errResp chatResponse
		if json.Unmarshal(body, &errResp) == nil && errResp.Error != nil {
			return "", fmt.Errorf("LLM API错误 (%d): %s", resp.StatusCode, errResp.Error.Message)
		}
		return "", fmt.Errorf("LLM API返回错误状态码: %d, body: %s", resp.StatusCode, string(body[:min(len(body), 200)]))
	}

	var chatResp chatResponse
	if err := json.Unmarshal(body, &chatResp); err != nil {
		return "", fmt.Errorf("解析LLM响应失败: %w", err)
	}

	if len(chatResp.Choices) == 0 {
		return "", fmt.Errorf("LLM返回空响应")
	}

	reply := chatResp.Choices[0].Message.Content
	if reply == "" && chatResp.Choices[0].Message.ReasoningContent != "" {
		reply = chatResp.Choices[0].Message.ReasoningContent
	}
	return reply, nil
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
