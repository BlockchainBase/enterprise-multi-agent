package database

import (
	"fmt"
	"multi-agent-platform/config"
	"multi-agent-platform/internal/model"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

func Init(cfg *config.DatabaseConfig) (*gorm.DB, error) {
	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=%s",
		cfg.Host, cfg.Port, cfg.User, cfg.Password, cfg.DBName, cfg.SSLMode)
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger:                                   logger.Default.LogMode(logger.Info),
		DisableForeignKeyConstraintWhenMigrating: true,
	})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to database: %w", err)
	}
	DB = db
	return db, nil
}

func Migrate(db *gorm.DB) error {
	return db.AutoMigrate(
		&model.SysUser{},
		&model.SysOrg{},
		&model.SysPost{},
		&model.AgentInfo{},
		&model.AgentWorkspace{},
		&model.AgentMemory{},
		&model.AgentIdentity{},
		&model.AgentOS{},
		&model.AgentMaster{},
		&model.CollabLevel{},
		&model.CollabTask{},
		&model.SkillInfo{},
		&model.AgentSkill{},
		&model.KnowledgeBase{},
		&model.MCPInterface{},
		&model.AgentMCP{},
		&model.AgentRunLog{},
		&model.OperateLog{},
	)
}
