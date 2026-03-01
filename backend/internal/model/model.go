package model

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"time"
)

// ==================== JSON 自定义类型 ====================

// JSON 自定义JSON类型，用于JSONB字段
type JSON map[string]interface{}

// Value 实现 driver.Valuer 接口（写入数据库）
func (j JSON) Value() (driver.Value, error) {
	if j == nil {
		return nil, nil
	}
	return json.Marshal(j)
}

// Scan 实现 sql.Scanner 接口（从数据库读取）
func (j *JSON) Scan(value interface{}) error {
	if value == nil {
		*j = nil
		return nil
	}
	var bytes []byte
	switch v := value.(type) {
	case []byte:
		bytes = v
	case string:
		bytes = []byte(v)
	default:
		return fmt.Errorf("failed to unmarshal JSON value: %v", value)
	}
	result := make(JSON)
	if err := json.Unmarshal(bytes, &result); err != nil {
		return err
	}
	*j = result
	return nil
}

// ==================== 用户与权限 ====================

// SysUser 系统用户表
type SysUser struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Username  string    `gorm:"size:64;uniqueIndex;not null" json:"username"`
	Password  string    `gorm:"size:256;not null" json:"-"`
	Phone     string    `gorm:"size:20" json:"phone"`
	RealName  string    `gorm:"size:64" json:"real_name"`
	OrgID     *uint     `gorm:"index" json:"org_id"`
	PostID    *uint     `gorm:"index" json:"post_id"`
	Role      string    `gorm:"size:32;default:user" json:"role"` // admin, user, viewer
	Status    string    `gorm:"size:20;default:active" json:"status"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt time.Time `gorm:"autoUpdateTime" json:"updated_at"`

	// 关联
	Org  *SysOrg  `gorm:"foreignKey:OrgID" json:"org,omitempty"`
	Post *SysPost `gorm:"foreignKey:PostID" json:"post,omitempty"`
}

func (SysUser) TableName() string {
	return "sys_users"
}

// SysOrg 组织机构表
type SysOrg struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	ParentID  *uint     `gorm:"index" json:"parent_id"`
	Name      string    `gorm:"size:128;not null" json:"name"`
	SortOrder int       `gorm:"default:0" json:"sort_order"`
	Status    string    `gorm:"size:20;default:active" json:"status"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`

	// 关联
	Children []SysOrg  `gorm:"foreignKey:ParentID" json:"children,omitempty"`
	Posts    []SysPost `gorm:"foreignKey:OrgID" json:"posts,omitempty"`
}

func (SysOrg) TableName() string {
	return "sys_orgs"
}

// SysPost 岗位表
type SysPost struct {
	ID      uint    `gorm:"primaryKey;autoIncrement" json:"id"`
	Name    string  `gorm:"size:128;not null" json:"name"`
	OrgID   uint    `gorm:"index;not null" json:"org_id"`
	AgentID *string `gorm:"size:64;index" json:"agent_id"` // 绑定的Agent，可为空
	Status  string  `gorm:"size:20;default:active" json:"status"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`

	// 关联
	Org   *SysOrg    `gorm:"foreignKey:OrgID" json:"org,omitempty"`
	Agent *AgentInfo `gorm:"foreignKey:AgentID;references:AgentID" json:"agent,omitempty"`
}

func (SysPost) TableName() string {
	return "sys_posts"
}

// ==================== Agent 核心 ====================

// AgentInfo Agent基本信息表
type AgentInfo struct {
	ID          uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID     string    `gorm:"size:64;uniqueIndex;not null" json:"agent_id"`
	PostID      *uint     `gorm:"index" json:"post_id"`
	Name        string    `gorm:"size:128;not null" json:"name"`
	Description string    `gorm:"size:512" json:"description"`
	Avatar      string    `gorm:"size:256" json:"avatar"`
	AgentType   string    `gorm:"size:32;default:professional" json:"agent_type"` // professional, coordinator
	Status      string    `gorm:"size:20;default:active" json:"status"`           // active, inactive, error
	CreatedAt   time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt   time.Time `gorm:"autoUpdateTime" json:"updated_at"`

	// 关联 - Agent四大组件
	Workspace *AgentWorkspace `gorm:"foreignKey:AgentID;references:AgentID" json:"workspace,omitempty"`
	Memory    []AgentMemory   `gorm:"foreignKey:AgentID;references:AgentID" json:"memory,omitempty"`
	Identity  *AgentIdentity  `gorm:"foreignKey:AgentID;references:AgentID" json:"identity,omitempty"`
	OS        *AgentOS        `gorm:"foreignKey:AgentID;references:AgentID" json:"os,omitempty"`
	Post      *SysPost        `gorm:"foreignKey:PostID" json:"post,omitempty"`
}

func (AgentInfo) TableName() string {
	return "agent_infos"
}

// AgentWorkspace Agent工作空间 - 存储任务数据、文件、流程
type AgentWorkspace struct {
	ID          uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID     string    `gorm:"size:64;uniqueIndex;not null" json:"agent_id"`
	TaskData    JSON      `gorm:"type:jsonb;default:'{}'" json:"task_data"`
	FileData    JSON      `gorm:"type:jsonb;default:'{}'" json:"file_data"`
	ProcessData JSON      `gorm:"type:jsonb;default:'{}'" json:"process_data"`
	CreatedAt   time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt   time.Time `gorm:"autoUpdateTime" json:"updated_at"`
}

func (AgentWorkspace) TableName() string {
	return "agent_workspaces"
}

// AgentMemory Agent记忆 - 短期/长期/经验记忆
type AgentMemory struct {
	ID         uint       `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID    string     `gorm:"size:64;index;not null" json:"agent_id"`
	MemoryType string     `gorm:"size:32;not null" json:"memory_type"` // short_term, long_term, experience
	Content    string     `gorm:"type:text;not null" json:"content"`
	Metadata   JSON       `gorm:"type:jsonb;default:'{}'" json:"metadata"`
	ExpiresAt  *time.Time `gorm:"index" json:"expires_at"`
	CreatedAt  time.Time  `gorm:"autoCreateTime" json:"created_at"`
}

func (AgentMemory) TableName() string {
	return "agent_memories"
}

// AgentIdentity Agent身份 - 权限与安全策略
type AgentIdentity struct {
	ID             uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID        string    `gorm:"size:64;uniqueIndex;not null" json:"agent_id"`
	Permissions    JSON      `gorm:"type:jsonb;default:'{}'" json:"permissions"`
	AccessScope    JSON      `gorm:"type:jsonb;default:'{}'" json:"access_scope"`
	SecurityPolicy JSON      `gorm:"type:jsonb;default:'{}'" json:"security_policy"`
	CreatedAt      time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt      time.Time `gorm:"autoUpdateTime" json:"updated_at"`
}

func (AgentIdentity) TableName() string {
	return "agent_identities"
}

// AgentOS Agent操作系统 - 工具与执行环境
type AgentOS struct {
	ID           uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID      string    `gorm:"size:64;uniqueIndex;not null" json:"agent_id"`
	ToolList     JSON      `gorm:"type:jsonb;default:'[]'" json:"tool_list"`
	ExecutionLog JSON      `gorm:"type:jsonb;default:'[]'" json:"execution_log"`
	RunStatus    string    `gorm:"size:32;default:idle" json:"run_status"` // idle, running, error
	CreatedAt    time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt    time.Time `gorm:"autoUpdateTime" json:"updated_at"`
}

func (AgentOS) TableName() string {
	return "agent_os"
}

// ==================== 主协调器 ====================

// AgentMaster 主协调Agent
type AgentMaster struct {
	ID                   uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	MasterAgentID        string    `gorm:"size:64;uniqueIndex;not null" json:"master_agent_id"`
	Status               string    `gorm:"size:20;default:active" json:"status"`
	CoordinationStrategy JSON      `gorm:"type:jsonb;default:'{}'" json:"coordination_strategy"`
	ConfigParams         JSON      `gorm:"type:jsonb;default:'{}'" json:"config_params"`
	CreatedAt            time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt            time.Time `gorm:"autoUpdateTime" json:"updated_at"`
}

func (AgentMaster) TableName() string {
	return "agent_masters"
}

// ==================== 人机协作 ====================

// CollabLevel 协作级别
type CollabLevel struct {
	ID            uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID       string    `gorm:"size:64;uniqueIndex;not null" json:"agent_id"`
	CurrentLevel  string    `gorm:"size:10;default:L3" json:"current_level"` // L2, L3, L4
	AllowedLevels JSON      `gorm:"type:jsonb;default:'[\"L2\",\"L3\",\"L4\"]'" json:"allowed_levels"`
	CreatedAt     time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt     time.Time `gorm:"autoUpdateTime" json:"updated_at"`
}

func (CollabLevel) TableName() string {
	return "collab_levels"
}

// CollabTask 协作任务
type CollabTask struct {
	ID           uint       `gorm:"primaryKey;autoIncrement" json:"id"`
	TaskID       string     `gorm:"size:64;uniqueIndex;not null" json:"task_id"`
	AgentID      string     `gorm:"size:64;index;not null" json:"agent_id"`
	UserID       uint       `gorm:"index;not null" json:"user_id"`
	Title        string     `gorm:"size:256;not null" json:"title"`
	Content      string     `gorm:"type:text" json:"content"`
	Status       string     `gorm:"size:32;default:pending" json:"status"` // pending, in_progress, review, completed, cancelled
	CollabLevel  string     `gorm:"size:10;default:L3" json:"collab_level"`
	ExecutionLog JSON       `gorm:"type:jsonb;default:'[]'" json:"execution_log"`
	CreatedAt    time.Time  `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt    time.Time  `gorm:"autoUpdateTime" json:"updated_at"`
	CompletedAt  *time.Time `json:"completed_at"`

	// 关联
	Agent *AgentInfo `gorm:"foreignKey:AgentID;references:AgentID" json:"agent,omitempty"`
	User  *SysUser   `gorm:"foreignKey:UserID" json:"user,omitempty"`
}

func (CollabTask) TableName() string {
	return "collab_tasks"
}

// ==================== 能力中心 ====================

// SkillInfo 技能信息
type SkillInfo struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	SkillID   string    `gorm:"size:64;uniqueIndex;not null" json:"skill_id"`
	Name      string    `gorm:"size:128;not null" json:"name"`
	SkillType string    `gorm:"size:32;default:atomic" json:"skill_type"` // atomic, composite
	Config    JSON      `gorm:"type:jsonb;default:'{}'" json:"config"`
	Status    string    `gorm:"size:20;default:active" json:"status"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (SkillInfo) TableName() string {
	return "skill_infos"
}

// AgentSkill Agent技能关联
type AgentSkill struct {
	ID         uint   `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID    string `gorm:"size:64;index;not null" json:"agent_id"`
	SkillID    string `gorm:"size:64;index;not null" json:"skill_id"`
	AuthStatus string `gorm:"size:20;default:authorized" json:"auth_status"` // authorized, pending, revoked

	// 关联
	Agent *AgentInfo `gorm:"foreignKey:AgentID;references:AgentID" json:"agent,omitempty"`
	Skill *SkillInfo `gorm:"foreignKey:SkillID;references:SkillID" json:"skill,omitempty"`
}

func (AgentSkill) TableName() string {
	return "agent_skills"
}

// KnowledgeBase 知识库
type KnowledgeBase struct {
	ID          uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Title       string    `gorm:"size:256;not null" json:"title"`
	Content     string    `gorm:"type:text;not null" json:"content"`
	Category    string    `gorm:"size:64;index" json:"category"`
	Permissions JSON      `gorm:"type:jsonb;default:'{}'" json:"permissions"`
	CreatedAt   time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (KnowledgeBase) TableName() string {
	return "knowledge_bases"
}

// MCPInterface MCP接口
type MCPInterface struct {
	ID         uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Name       string    `gorm:"size:128;not null" json:"name"`
	Endpoint   string    `gorm:"size:512;not null" json:"endpoint"`
	Params     JSON      `gorm:"type:jsonb;default:'{}'" json:"params"`
	AuthConfig JSON      `gorm:"type:jsonb;default:'{}'" json:"auth_config"`
	RateLimit  int       `gorm:"default:100" json:"rate_limit"`
	Status     string    `gorm:"size:20;default:active" json:"status"`
	CreatedAt  time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (MCPInterface) TableName() string {
	return "mcp_interfaces"
}

// AgentMCP Agent与MCP关联
type AgentMCP struct {
	ID             uint   `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID        string `gorm:"size:64;index;not null" json:"agent_id"`
	MCPID          uint   `gorm:"index;not null" json:"mcp_id"`
	CallPermission string `gorm:"size:20;default:allowed" json:"call_permission"` // allowed, denied
	CallLimit      int    `gorm:"default:1000" json:"call_limit"`

	// 关联
	Agent *AgentInfo    `gorm:"foreignKey:AgentID;references:AgentID" json:"agent,omitempty"`
	MCP   *MCPInterface `gorm:"foreignKey:MCPID" json:"mcp,omitempty"`
}

func (AgentMCP) TableName() string {
	return "agent_mcps"
}

// ==================== 日志 ====================

// AgentRunLog Agent运行日志
type AgentRunLog struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID   string    `gorm:"size:64;index;not null" json:"agent_id"`
	Action    string    `gorm:"size:128;not null" json:"action"`
	Detail    string    `gorm:"type:text" json:"detail"`
	Level     string    `gorm:"size:20;default:info" json:"level"` // info, warn, error
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (AgentRunLog) TableName() string {
	return "agent_run_logs"
}

// OperateLog 操作日志
type OperateLog struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID    uint      `gorm:"index;not null" json:"user_id"`
	Action    string    `gorm:"size:128;not null" json:"action"`
	Target    string    `gorm:"size:256" json:"target"`
	Detail    string    `gorm:"size:512" json:"detail"`
	IP        string    `gorm:"size:64" json:"ip"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (OperateLog) TableName() string {
	return "operate_logs"
}

// LoginLog 登录日志
type LoginLog struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID    uint      `gorm:"index" json:"user_id"`
	Username  string    `gorm:"size:64;not null" json:"username"`
	IP        string    `gorm:"size:64" json:"ip"`
	UserAgent string    `gorm:"size:256" json:"user_agent"`
	Status    string    `gorm:"size:20;default:success" json:"status"` // success, failed
	Message   string    `gorm:"size:256" json:"message"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (LoginLog) TableName() string {
	return "login_logs"
}

// ==================== 员工-Agent实例化 ====================

// UserAgent 员工专属Agent实例（员工 = Agent的实例化）
type UserAgent struct {
	ID             uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID         uint      `gorm:"uniqueIndex;not null" json:"user_id"`
	AgentTemplateID string   `gorm:"size:64;not null" json:"agent_template_id"` // 模板Agent ID
	Name           string    `gorm:"size:100" json:"name"` // 如"张医生的AI助手"
	Status         string    `gorm:"size:20;default:active" json:"status"` // active, inactive
	CreatedAt      time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt      time.Time `gorm:"autoUpdateTime" json:"updated_at"`

	// 关联
	User   *SysUser   `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Template *AgentInfo `gorm:"foreignKey:AgentTemplateID;references:AgentID" json:"template,omitempty"`
}

func (UserAgent) TableName() string {
	return "user_agents"
}

// UserWorkspace 员工独立工作空间
type UserWorkspace struct {
	ID          uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID      uint      `gorm:"uniqueIndex;not null" json:"user_id"`
	TaskData    JSON      `gorm:"type:jsonb;default:'{}'" json:"task_data"`
	FileData    JSON      `gorm:"type:jsonb;default:'{}'" json:"file_data"`
	ProcessData JSON      `gorm:"type:jsonb;default:'{}'" json:"process_data"`
	CreatedAt   time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt   time.Time `gorm:"autoUpdateTime" json:"updated_at"`
}

func (UserWorkspace) TableName() string {
	return "user_workspaces"
}

// UserMemory 员工独立记忆系统
type UserMemory struct {
	ID         uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID     uint      `gorm:"index;not null" json:"user_id"`
	MemoryType string    `gorm:"size:50" json:"memory_type"` // short_term, long_term, experience
	Content    string    `gorm:"type:text" json:"content"`
	Metadata   JSON      `gorm:"type:jsonb;default:'{}'" json:"metadata"`
	CreatedAt  time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (UserMemory) TableName() string {
	return "user_memories"
}

// UserChatHistory 员工对话历史
type UserChatHistory struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID    uint      `gorm:"index;not null" json:"user_id"`
	Role      string    `gorm:"size:20;not null" json:"role"` // user, assistant
	Content   string    `gorm:"type:text;not null" json:"content"`
	AgentID   string    `gorm:"size:64" json:"agent_id"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (UserChatHistory) TableName() string {
	return "user_chat_history"
}

// ==================== 患者系统 ====================

// PatientUser 患者用户
type PatientUser struct {
	ID          uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Phone       string    `gorm:"size:20;uniqueIndex;not null" json:"phone"`
	Password    string    `gorm:"size:256" json:"-"`
	Name        string    `gorm:"size:64" json:"name"`
	IDCard      string    `gorm:"size:20" json:"id_card"`
	Gender      string    `gorm:"size:10" json:"gender"`
	BirthDate   string    `gorm:"size:20" json:"birth_date"`
	MedicalCard string    `gorm:"size:64" json:"medical_card"`
	Status      string    `gorm:"size:20;default:active" json:"status"`
	CreatedAt   time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt   time.Time `gorm:"autoUpdateTime" json:"updated_at"`
}

func (PatientUser) TableName() string {
	return "patient_users"
}

// PatientAgent 患者-Agent 关联
type PatientAgent struct {
	ID             uint       `gorm:"primaryKey;autoIncrement" json:"id"`
	AgentID        string     `gorm:"size:64;index;not null" json:"agent_id"`
	PatientID      uint       `gorm:"index;not null" json:"patient_id"`
	ConversationID string     `gorm:"size:64;uniqueIndex" json:"conversation_id"`
	ServiceType    string     `gorm:"size:32" json:"service_type"` // triage(导诊), pre_diagnosis(预问诊), escort(陪诊), consult(咨询), followup(随访)
	Status         string     `gorm:"size:20;default:active" json:"status"`
	LastActiveAt   *time.Time `json:"last_active_at"`
	CreatedAt      time.Time  `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt      time.Time  `gorm:"autoUpdateTime" json:"updated_at"`

	// 关联
	Patient *PatientUser `gorm:"foreignKey:PatientID" json:"patient,omitempty"`
	Agent   *AgentInfo   `gorm:"foreignKey:AgentID;references:AgentID" json:"agent,omitempty"`
}

func (PatientAgent) TableName() string {
	return "patient_agents"
}

// PatientChatHistory 患者会话历史 (隔离存储)
type PatientChatHistory struct {
	ID             uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	PatientID      uint      `gorm:"index;not null" json:"patient_id"`
	ConversationID string    `gorm:"size:64;index" json:"conversation_id"`
	Role           string    `gorm:"size:20;not null" json:"role"` // user, assistant
	Content        string    `gorm:"type:text;not null" json:"content"`
	AgentID        string    `gorm:"size:64" json:"agent_id"`
	CreatedAt      time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (PatientChatHistory) TableName() string {
	return "patient_chat_history"
}

// PatientMemory 患者记忆 (隔离存储)
type PatientMemory struct {
	ID             uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	PatientID      uint      `gorm:"index;not null" json:"patient_id"`
	ConversationID string    `gorm:"size:64" json:"conversation_id"`
	MemoryType     string    `gorm:"size:50" json:"memory_type"` // short_term, long_term, symptom, history
	Content        string    `gorm:"type:text" json:"content"`
	Metadata       JSON      `gorm:"type:jsonb;default:'{}'" json:"metadata"`
	CreatedAt      time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (PatientMemory) TableName() string {
	return "patient_memories"
}

// SMSCode 短信验证码
type SMSCode struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Phone     string    `gorm:"size:20;index;not null" json:"phone"`
	Code      string    `gorm:"size:10;not null" json:"code"`
	Purpose   string    `gorm:"size:20;not null" json:"purpose"` // login, register
	ExpiresAt time.Time `gorm:"index" json:"expires_at"`
	UsedAt    *time.Time `json:"used_at"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
}

func (SMSCode) TableName() string {
	return "sms_codes"
}

// ==================== 系统配置 ====================

// SystemConfig 系统配置表（键值对）
type SystemConfig struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Key       string    `gorm:"size:128;uniqueIndex;not null" json:"key"`
	Value     string    `gorm:"type:text" json:"value"`
	CreatedAt time.Time `gorm:"autoCreateTime" json:"created_at"`
	UpdatedAt time.Time `gorm:"autoUpdateTime" json:"updated_at"`
}

func (SystemConfig) TableName() string {
	return "system_configs"
}
