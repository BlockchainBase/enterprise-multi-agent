import { create } from 'zustand';
import { agentAPI } from '@/api/client';
import type { AgentInfo } from '@/types';

interface AgentState {
  agents: AgentInfo[];
  selected: AgentInfo | null;
  total: number;
  loading: boolean;
  fetchAgent: (id: string) => Promise<void>;
  fetchAgents: (params?: Record<string, string>) => Promise<void>;
}

export const useAgentStore = create<AgentState>((set) => ({
  agents: [],
  selected: null,
  total: 0,
  loading: false,
  fetchAgents: async (params) => {
    set({ loading: true });
    try {
      const res = await agentAPI.list(params as { status?: string; agent_type?: string; page?: number; page_size?: number });
      set({ agents: (res.data || []) as AgentInfo[], total: res.total, loading: false });
    } catch {
      set({ loading: false });
    }
  },
  fetchAgent: async (id: string) => {
    set({ loading: true });
    try {
      const res = await agentAPI.get(id);
      const agent = res.agent as AgentInfo;
      set({ selected: agent, loading: false });
    } catch {
      set({ loading: false });
    }
  },
}));
