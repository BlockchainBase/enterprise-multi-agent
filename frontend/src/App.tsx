import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import AppLayout from '@/components/common/AppLayout';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import AdminWorkStation from '@/pages/AdminWorkStation';
import EmployeeWorkStation from '@/pages/EmployeeWorkStation';
import AgentManagement from '@/pages/AgentManagement';
import AgentDetail from '@/pages/AgentDetail';
import WorkStation from '@/pages/WorkStation';
import CoordinatorConsole from '@/pages/CoordinatorConsole';
import Organization from '@/pages/Organization';
import SkillCenter from '@/pages/SkillCenter';
import KnowledgeBase from '@/pages/KnowledgeBase';
import MCPCenter from '@/pages/MCPCenter';
import SystemMonitorConsole from '@/pages/SystemMonitorConsole';
import Logs from '@/pages/Logs';
import LoginLogs from '@/pages/LoginLogs';
import Settings from '@/pages/Settings';
import PatientLogin from '@/pages/PatientLogin';
import PatientWorkStation from '@/pages/PatientWorkStation';
import Hospital3D from '@/pages/Hospital3D';

import { useAuthStore } from '@/stores/authStore';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem('token');
  return token ? <>{children}</> : <Navigate to="/login" />;
}

function HomePage() {
  const { role } = useAuthStore();
  // 管理员显示管理员工作台，员工显示个性化工作台
  return role === 'admin' ? <AdminWorkStation /> : <EmployeeWorkStation />;
}

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={{ token: { colorPrimary: '#1890ff', borderRadius: 6 } }}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<PrivateRoute><AppLayout /></PrivateRoute>}>
            <Route index element={<HomePage />} />
            <Route path="agents" element={<AgentManagement />} />
            <Route path="agents/:agentId" element={<AgentDetail />} />
            <Route path="workstation" element={<WorkStation />} />
            <Route path="organization" element={<Organization />} />
            <Route path="skills" element={<SkillCenter />} />
            <Route path="knowledge" element={<KnowledgeBase />} />
            <Route path="mcp" element={<MCPCenter />} />
            <Route path="monitor" element={<SystemMonitorConsole />} />
            <Route path="logs" element={<Logs />} />
            <Route path="login-logs" element={<LoginLogs />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          {/* 患者端 - 独立路由，不需要AppLayout */}
          <Route path="/patient-login" element={<PatientLogin />} />
          <Route path="/patient-workstation" element={<PatientWorkStation />} />
          {/* 3D可视化 - 独立页面 */}
          <Route path="/hospital-3d" element={<Hospital3D />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}
