import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { Suspense, lazy, useState, useEffect } from 'react';
import AppLayout from '@/components/common/AppLayout';
import { useAuthStore } from '@/stores/authStore';

// 路由懒加载 - 代码分割
const Login = lazy(() => import('@/pages/Login'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const AdminWorkStation = lazy(() => import('@/pages/AdminWorkStation'));
const EmployeeWorkStation = lazy(() => import('@/pages/EmployeeWorkStation'));
const AgentManagement = lazy(() => import('@/pages/AgentManagement'));
const AgentDetail = lazy(() => import('@/pages/AgentDetail'));
const WorkStation = lazy(() => import('@/pages/WorkStation'));
const CoordinatorConsole = lazy(() => import('@/pages/CoordinatorConsole'));
const Organization = lazy(() => import('@/pages/Organization'));
const SkillCenter = lazy(() => import('@/pages/SkillCenter'));
const KnowledgeBase = lazy(() => import('@/pages/KnowledgeBase'));
const MCPCenter = lazy(() => import('@/pages/MCPCenter'));
const SystemMonitorConsole = lazy(() => import('@/pages/SystemMonitorConsole'));
const Logs = lazy(() => import('@/pages/Logs'));
const LoginLogs = lazy(() => import('@/pages/LoginLogs'));
const Settings = lazy(() => import('@/pages/Settings'));
const PatientLogin = lazy(() => import('@/pages/PatientLogin'));
const PatientWorkStation = lazy(() => import('@/pages/PatientWorkStation'));
const Hospital3D = lazy(() => import('@/pages/Hospital3D'));

// 简化的加载指示器
function PageLoader() {
  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      height: '100vh',
      background: '#f0f2f5'
    }}>
      <div style={{
        width: 40,
        height: 40,
        border: '3px solid #e6e6e6',
        borderTop: '3px solid #1890ff',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite'
      }} />
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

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
        <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* 登录页面 */}
          <Route path="/login" element={<Login />} />
          
          {/* 3D元宇宙 - 主入口 */}
          <Route path="/" element={<Hospital3D />} />
          
          {/* 管理平台 - 需要登录 */}
          <Route path="/admin" element={<PrivateRoute><AppLayout /></PrivateRoute>}>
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
          
          {/* 患者端 - 独立路由 */}
          <Route path="/patient-login" element={<PatientLogin />} />
          <Route path="/patient-workstation" element={<PatientWorkStation />} />
          
          {/* 兼容旧路由 - 重定向到管理平台 */}
          <Route path="/workstation" element={<Navigate to="/admin/workstation" replace />} />
          <Route path="/organization" element={<Navigate to="/admin/organization" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </ConfigProvider>
  );
}
