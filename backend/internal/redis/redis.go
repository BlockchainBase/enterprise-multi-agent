package redis

import (
	"context"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
	"multi-agent-platform/config"
)

// Client Redis客户端单例
var Client *redis.Client

// Init 初始化Redis连接
func Init(cfg *config.RedisConfig) error {
	Client = redis.NewClient(&redis.Options{
		Addr:     fmt.Sprintf("%s:%s", cfg.Host, cfg.Port),
		Password: cfg.Password,
		DB:       cfg.DB,
	})

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := Client.Ping(ctx).Err(); err != nil {
		return fmt.Errorf("redis connection failed: %w", err)
	}

	return nil
}

// Close 关闭Redis连接
func Close() error {
	if Client != nil {
		return Client.Close()
	}
	return nil
}

// ==================== Session 管理 ====================

// SetSession 设置Session
func SetSession(ctx context.Context, userID uint, token string, expiration time.Duration) error {
	key := fmt.Sprintf("session:%d", userID)
	return Client.Set(ctx, key, token, expiration).Err()
}

// GetSession 获取Session
func GetSession(ctx context.Context, userID uint) (string, error) {
	key := fmt.Sprintf("session:%d", userID)
	return Client.Get(ctx, key).Result()
}

// DeleteSession 删除Session
func DeleteSession(ctx context.Context, userID uint) error {
	key := fmt.Sprintf("session:%d", userID)
	return Client.Del(ctx, key).Err()
}

// ==================== 限流 ====================

// IncrWithExpire 原子递增并设置过期（用于限流）
func IncrWithExpire(ctx context.Context, key string, expiration time.Duration) (int64, error) {
	pipe := Client.Pipeline()
	incr := pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, expiration)
	_, err := pipe.Exec(ctx)
	if err != nil {
		return 0, err
	}
	return incr.Val(), nil
}

// TryAcquireLock 尝试获取分布式锁
func TryAcquireLock(ctx context.Context, key string, expiration time.Duration) (bool, error) {
	return Client.SetNX(ctx, key, "1", expiration).Result()
}

// ReleaseLock 释放分布式锁
func ReleaseLock(ctx context.Context, key string) error {
	return Client.Del(ctx, key).Err()
}

// ==================== 缓存 ====================

// SetCache 设置缓存
func SetCache(ctx context.Context, key string, value interface{}, expiration time.Duration) error {
	return Client.Set(ctx, key, value, expiration).Err()
}

// GetCache 获取缓存
func GetCache(ctx context.Context, key string) (string, error) {
	return Client.Get(ctx, key).Result()
}

// DeleteCache 删除缓存
func DeleteCache(ctx context.Context, key string) error {
	return Client.Del(ctx, key).Err()
}