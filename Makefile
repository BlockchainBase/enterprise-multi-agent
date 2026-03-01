.PHONY: dev-deps dev-backend dev-frontend dev build docker-up docker-down clean help

help:
	@echo "企业多Agent协同平台 - 开发命令"
	@echo "  make dev-deps     启动PostgreSQL和Redis"
	@echo "  make dev-backend  启动后端API"
	@echo "  make dev-frontend 启动前端开发服务器"
	@echo "  make build        编译后端+前端"
	@echo "  make docker-up    Docker全栈启动"
	@echo "  make docker-down  Docker停止"
	@echo "  make clean        清理构建产物"

dev-deps:
	docker compose up -d postgres redis
	@echo "等待数据库就绪..."
	@sleep 3
	@echo "PostgreSQL和Redis已启动"

dev-backend:
	cd backend && DB_HOST=localhost DB_PORT=5432 DB_USER=agent_admin DB_PASSWORD=agent_admin_123 DB_NAME=multi_agent_platform DB_SSL_MODE=disable SERVER_PORT=8090 JWT_SECRET=dev-secret go run ./cmd/api/

dev-frontend:
	cd frontend && npm run dev

build:
	cd backend && go build -o ./server ./cmd/api/
	cd frontend && npm run build

docker-up:
	docker compose up -d --build

docker-down:
	docker compose down

clean:
	rm -f backend/server
	rm -rf frontend/dist
