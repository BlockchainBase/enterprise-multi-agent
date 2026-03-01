export interface SysUser {
  id: number;
  username: string;
  phone: string;
  real_name: string;
  org_id: number | null;
  post_id: number | null;
  role: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface SysOrg {
  id: number;
  parent_id: number | null;
  name: string;
  sort_order: number;
  status: string;
  created_at: string;
  children?: SysOrg[];
  posts?: SysPost[];
}

export interface SysPost {
  id: number;
  name: string;
  code: string;
  level: string;
  org_id: number;
  agent_id: string | null;
  status: string;
  created_at: string;
  org?: SysOrg;
  agent?: AgentInfo;
}

export interface AgentInfo {
  id: number;
  agent_id: string;
  post_id: number | null;
  name: string;
  description: string;
  avatar: string;
  agent_type: string;
  status: string;
  created_at: string;
  updated_at: string;
  workspace?: AgentWorkspace;
  memory?: AgentMemory[];
  identity?: AgentIdentity;
  os?: AgentOS;
}

export interface AgentWorkspace {
  id: number;
  agent_id: string;
  task_data: Record<string, unknown>;
  file_data: Record<string, unknown>;
  process_data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AgentMemory {
  id: number;
  agent_id: string;
  memory_type: string;
  content: string;
  metadata: Record<string, unknown>;
  expires_at: string | null;
  created_at: string;
}

export interface AgentIdentity {
  id: number;
  agent_id: string;
  permissions: Record<string, unknown>;
  access_scope: Record<string, unknown>;
  security_policy: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AgentOS {
  id: number;
  agent_id: string;
  tool_list: unknown[];
  execution_log: unknown[];
  run_status: string;
  created_at: string;
  updated_at: string;
}

export interface CollabTask {
  id: number;
  task_id: string;
  agent_id: string;
  user_id: number;
  title: string;
  content: string;
  status: string;
  collab_level: string;
  execution_log: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  agent?: AgentInfo;
}

export interface CollabLevel {
  id: number;
  agent_id: string;
  current_level: string;
  allowed_levels: string[];
  created_at: string;
  updated_at: string;
}

export interface SkillInfo {
  id: number;
  skill_id: string;
  name: string;
  skill_type: string;
  config: Record<string, unknown>;
  status: string;
  created_at: string;
}

export interface KnowledgeBase {
  id: number;
  title: string;
  content: string;
  category: string;
  permissions: Record<string, unknown>;
  created_at: string;
}

export interface MCPInterface {
  id: number;
  name: string;
  endpoint: string;
  params: Record<string, unknown>;
  auth_config: Record<string, unknown>;
  rate_limit: number;
  status: string;
  created_at: string;
}

export interface AgentRunLog {
  id: number;
  agent_id: string;
  action: string;
  detail: string;
  level: string;
  created_at: string;
}

export interface PlatformStats {
  total_agents: number;
  active_agents: number;
  total_tasks: number;
  pending_tasks: number;
  running_tasks: number;
  completed_tasks: number;
  total_skills: number;
  total_knowledge: number;
  total_mcp: number;
}

export interface ChatMessage {
  role: 'user' | 'agent';
  content: string;
  timestamp: string;
  agent_id?: string;
}
