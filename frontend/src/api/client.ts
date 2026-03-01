const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

function getAuthToken(): string | null {
  return localStorage.getItem('token');
}

// 通用请求客户端，支持自定义token
class APIClient {
  async get<T = any>(endpoint: string, options?: { token?: string }): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET', ...options });
  }

  async post<T = any>(endpoint: string, data?: any, options?: { token?: string }): Promise<T> {
    return this.request<T>(endpoint, { 
      method: 'POST', 
      body: JSON.stringify(data || {}),
      ...options 
    });
  }

  async put<T = any>(endpoint: string, data?: any, options?: { token?: string }): Promise<T> {
    return this.request<T>(endpoint, { 
      method: 'PUT', 
      body: JSON.stringify(data || {}),
      ...options 
    });
  }

  async delete<T = any>(endpoint: string, options?: { token?: string }): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE', ...options });
  }

  private async request<T = any>(
    endpoint: string, 
    options: RequestInit & { token?: string } = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}/api/v1${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    // 优先使用自定义token，否则使用默认token
    const token = options.token || getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers: { ...headers, ...options?.headers },
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`API Error ${response.status}: ${text}`);
    }

    if (response.status === 204) return {} as T;
    return response.json();
  }
}

export const client = new APIClient();

export async function fetchAPI<T = any>(
  endpoint: string,
  options?: RequestInit,
): Promise<T> {
  const url = `${API_BASE_URL}/api/v1${endpoint}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers: { ...headers, ...options?.headers },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`API Error ${response.status}: ${text}`);
  }

  if (response.status === 204) return {} as T;
  return response.json();
}

// ==================== Auth API ====================
export const authAPI = {
  login: (username: string, password: string) =>
    fetchAPI<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  getProfile: () => fetchAPI<{ user: any }>('/auth/profile'),
};

// ==================== User API ====================
export const userAPI = {
  list: (params?: {
    username?: string;
    real_name?: string;
    role?: string;
    status?: string;
    org_id?: string;
    page?: number;
    page_size?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.username) sp.append('username', params.username);
    if (params?.real_name) sp.append('real_name', params.real_name);
    if (params?.role) sp.append('role', params.role);
    if (params?.status) sp.append('status', params.status);
    if (params?.org_id) sp.append('org_id', params.org_id);
    if (params?.page) sp.append('page', String(params.page));
    if (params?.page_size) sp.append('page_size', String(params.page_size));
    return fetchAPI<{ data: any[]; total: number; page: number; size: number }>(`/users?${sp}`);
  },
  get: (id: string) => fetchAPI<{ user: any }>(`/users/${id}`),
  create: (data: {
    username: string;
    password: string;
    phone?: string;
    real_name?: string;
    org_id?: number;
    post_id?: number;
    role?: string;
  }) => fetchAPI<{ message: string; user: any }>('/users', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: {
    phone?: string;
    real_name?: string;
    org_id?: number;
    post_id?: number;
    role?: string;
  }) => fetchAPI<{ message: string; user: any }>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) => fetchAPI<{ message: string }>(`/users/${id}`, { method: 'DELETE' }),
  updateStatus: (id: string, status: string) =>
    fetchAPI<{ message: string }>(`/users/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  resetPassword: (id: string, newPassword: string) =>
    fetchAPI<{ message: string }>(`/users/${id}/reset-password`, { method: 'POST', body: JSON.stringify({ new_password: newPassword }) }),
};

// ==================== Agent API ====================
export const agentAPI = {
  list: (params?: { status?: string; agent_type?: string; page?: number; page_size?: number }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.append('status', params.status);
    if (params?.agent_type) sp.append('agent_type', params.agent_type);
    if (params?.page) sp.append('page', String(params.page));
    if (params?.page_size) sp.append('page_size', String(params.page_size));
    return fetchAPI<{ data: any[]; total: number }>(`/agents?${sp}`);
  },
  get: (id: string) => fetchAPI<{ agent: any; collab_level: any }>(`/agents/${id}`),
  create: (data: any) => fetchAPI('/agents', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) =>
    fetchAPI(`/agents/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) => fetchAPI(`/agents/${id}`, { method: 'DELETE' }),
  start: (id: string) => fetchAPI(`/agents/${id}/start`, { method: 'POST' }),
  stop: (id: string) => fetchAPI(`/agents/${id}/stop`, { method: 'POST' }),
  restart: (id: string) => fetchAPI(`/agents/${id}/restart`, { method: 'POST' }),
  getWorkspace: (id: string) => fetchAPI<{ workspace: any }>(`/agents/${id}/workspace`),
  getMemory: (id: string) => fetchAPI<{ memories: any[] }>(`/agents/${id}/memory`),
  addMemory: (id: string, data: any) =>
    fetchAPI(`/agents/${id}/memory`, { method: 'POST', body: JSON.stringify(data) }),
  getIdentity: (id: string) => fetchAPI<{ identity: any }>(`/agents/${id}/identity`),
  getOS: (id: string) => fetchAPI<{ os: any }>(`/agents/${id}/os`),
};

// ==================== Org API ====================
export const orgAPI = {
  listOrgs: () => fetchAPI<{ data: any[] }>('/org/tree'),
  createOrg: (data: any) => fetchAPI('/org', { method: 'POST', body: JSON.stringify(data) }),
  listPosts: (orgId?: string) => {
    const sp = orgId ? `?org_id=${orgId}` : '';
    return fetchAPI<{ data: any[] }>(`/org/posts${sp}`);
  },
  createPost: (data: any) => fetchAPI('/org/posts', { method: 'POST', body: JSON.stringify(data) }),
  bindAgent: (postId: string, agentId: string) =>
    fetchAPI(`/org/posts/${postId}/bind-agent`, { method: 'POST', body: JSON.stringify({ agent_id: agentId }) }),
};

// ==================== Collab API ====================
export const collabAPI = {
  listTasks: (params?: { status?: string; agent_id?: string; page?: number; page_size?: number }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.append('status', params.status);
    if (params?.agent_id) sp.append('agent_id', params.agent_id);
    if (params?.page) sp.append('page', String(params.page));
    if (params?.page_size) sp.append('page_size', String(params.page_size));
    return fetchAPI<{ data: any[]; total: number }>(`/collab/tasks?${sp}`);
  },
  createTask: (data: any) =>
    fetchAPI('/collab/tasks', { method: 'POST', body: JSON.stringify(data) }),
  updateTask: (id: string, data: any) =>
    fetchAPI(`/collab/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  chatWithAgent: (agentId: string, message: string) =>
    fetchAPI<{ reply: string; status: string; model?: string }>(`/collab/chat/${agentId}`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  getLevel: (agentId: string) => fetchAPI<{ level: any }>(`/collab/levels/${agentId}`),
  switchLevel: (agentId: string, level: string) =>
    fetchAPI(`/collab/levels/${agentId}`, { method: 'PUT', body: JSON.stringify({ level }) }),
};

// ==================== Skill API ====================
export const skillAPI = {
  list: (params?: { type?: string }) => {
    const sp = new URLSearchParams();
    if (params?.type) sp.append('type', params.type);
    return fetchAPI<{ data: any[]; total: number }>(`/skills?${sp}`);
  },
  get: (id: string) => fetchAPI(`/skills/${id}`),
  create: (data: any) => fetchAPI('/skills', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) =>
    fetchAPI(`/skills/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) => fetchAPI(`/skills/${id}`, { method: 'DELETE' }),
};

// ==================== Knowledge API ====================
export const knowledgeAPI = {
  list: (params?: { category?: string; page?: number; page_size?: number }) => {
    const sp = new URLSearchParams();
    if (params?.category) sp.append('category', params.category);
    if (params?.page) sp.append('page', String(params.page));
    if (params?.page_size) sp.append('page_size', String(params.page_size));
    return fetchAPI<{ data: any[]; total: number }>(`/knowledge?${sp}`);
  },
  get: (id: string) => fetchAPI(`/knowledge/${id}`),
  create: (data: any) => fetchAPI('/knowledge', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) =>
    fetchAPI(`/knowledge/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) => fetchAPI(`/knowledge/${id}`, { method: 'DELETE' }),
};

// ==================== MCP API ====================
export const mcpAPI = {
  list: (params?: { status?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.append('status', params.status);
    return fetchAPI<{ data: any[]; total: number }>(`/mcp?${sp}`);
  },
  get: (id: string) => fetchAPI(`/mcp/${id}`),
  create: (data: any) =>
    fetchAPI('/mcp', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) =>
    fetchAPI(`/mcp/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) => fetchAPI(`/mcp/${id}`, { method: 'DELETE' }),
};

// ==================== Monitor API ====================
export const monitorAPI = {
  getStats: () => fetchAPI<any>('/public/stats'),
  getAlerts: (params?: { level?: string }) => {
    const sp = new URLSearchParams();
    if (params?.level) sp.append('level', params.level);
    return fetchAPI<{ data: any[] }>(`/monitor/alerts?${sp}`);
  },
  getDashboard: () => fetchAPI<any>('/monitor/dashboard'),
};

// ==================== Log API ====================
export const logAPI = {
  list: (params?: {
    level?: string;
    agent_id?: string;
    page?: number;
    page_size?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.level) sp.append('level', params.level);
    if (params?.agent_id) sp.append('agent_id', params.agent_id);
    if (params?.page) sp.append('page', String(params.page));
    if (params?.page_size) sp.append('page_size', String(params.page_size));
    return fetchAPI<{ data: any[]; total: number }>(`/monitor/logs?${sp}`);
  },
  export: (params?: Record<string, string>) => {
    const sp = new URLSearchParams(params);
    return fetchAPI(`/monitor/logs/export?${sp}`);
  },
};

// ==================== Settings API ====================
export const settingsAPI = {
  getLLM: () => fetchAPI<{ api_key: string; base_url: string; model: string; temperature: number; max_tokens: number; configured: boolean }>('/settings/llm'),
  updateLLM: (data: { api_key?: string; base_url: string; model: string; temperature: number; max_tokens: number }) =>
    fetchAPI<{ message: string }>('/settings/llm', { method: 'PUT', body: JSON.stringify(data) }),
  testLLM: () => fetchAPI<{ reply: string; model: string }>('/settings/llm/test', { method: 'POST' }),
};

// ==================== Login Log API ====================
export const loginLogAPI = {
  list: (params?: {
    username?: string;
    status?: string;
    page?: number;
    page_size?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.username) sp.append('username', params.username);
    if (params?.status) sp.append('status', params.status);
    if (params?.page) sp.append('page', String(params.page));
    if (params?.page_size) sp.append('page_size', String(params.page_size));
    return fetchAPI<{ logs: any[]; total: number; page: number; page_size: number }>(`/login-logs?${sp}`);
  },
};

// ==================== User Agent API (员工专属Agent) ====================
export const userAgentAPI = {
  // 获取当前用户的Agent实例
  getMyAgent: () => fetchAPI<{ data: any }>('/user-agents/me'),
  // 更新我的Agent配置
  updateMyAgent: (data: { name?: string; status?: string }) =>
    fetchAPI<{ data: any }>('/user-agents/me', { method: 'PUT', body: JSON.stringify(data) }),
  // 获取我的工作空间
  getMyWorkspace: () => fetchAPI<{ data: any }>('/user-agents/me/workspace'),
  // 更新我的工作空间
  updateMyWorkspace: (data: { task_data?: any; file_data?: any; process_data?: any }) =>
    fetchAPI<{ data: any }>('/user-agents/me/workspace', { method: 'PUT', body: JSON.stringify(data) }),
  // 获取我的记忆
  getMyMemory: (type?: string) => {
    const sp = type ? `?type=${type}` : '';
    return fetchAPI<{ data: any[] }>(`/user-agents/me/memory${sp}`);
  },
  // 添加记忆
  addMyMemory: (data: { memory_type: string; content: string; metadata?: any }) =>
    fetchAPI<{ data: any }>('/user-agents/me/memory', { method: 'POST', body: JSON.stringify(data) }),
  // 获取对话历史
  getMyChatHistory: (limit?: number) => {
    const sp = limit ? `?limit=${limit}` : '';
    return fetchAPI<{ data: any[] }>(`/user-agents/me/chat-history${sp}`);
  },
  // 添加对话消息
  addMyChatMessage: (data: { role: string; content: string; agent_id?: string }) =>
    fetchAPI<{ data: any }>('/user-agents/me/chat-history', { method: 'POST', body: JSON.stringify(data) }),
};

// ==================== Public API ====================
export const publicAPI = {
  getStats: () => fetchAPI<any>('/public/stats'),
  listAgents: () => fetchAPI<{ data: any[]; total: number }>('/public/agents'),
  getCoordinator: () => fetchAPI<{ coordinator: any }>('/public/coordinator'),
  listTasks: () => fetchAPI<{ data: any[]; total: number }>('/public/tasks'),
};
