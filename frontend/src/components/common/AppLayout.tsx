import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Avatar, Dropdown, Space, Typography, Tag } from 'antd';
import {
  DashboardOutlined, RobotOutlined, DesktopOutlined, ApartmentOutlined,
  TeamOutlined, ThunderboltOutlined, BookOutlined, ApiOutlined,
  MonitorOutlined, FileTextOutlined, SettingOutlined, LogoutOutlined, UserOutlined,
  SafetyOutlined, AppstoreOutlined,
} from '@ant-design/icons';
import { useAuthStore, UserRole } from '@/stores/authStore';

const { Header, Sider, Content } = Layout;

// 管理员菜单
const adminMenuItems = [
  { key: '/', icon: <DashboardOutlined />, label: '工作台' },
  { key: '/hospital-3d', icon: <AppstoreOutlined />, label: '3D可视化' },
  { key: '/agents', icon: <RobotOutlined />, label: 'Agent管理' },
  { key: '/workstation', icon: <DesktopOutlined />, label: '人机协同' },
  { key: '/organization', icon: <TeamOutlined />, label: '组织架构' },
  { key: '/skills', icon: <ThunderboltOutlined />, label: '技能中心' },
  { key: '/knowledge', icon: <BookOutlined />, label: '知识库' },
  { key: '/mcp', icon: <ApiOutlined />, label: 'MCP接口' },
  { key: '/monitor', icon: <MonitorOutlined />, label: '监控中心' },
  { key: '/logs', icon: <FileTextOutlined />, label: '日志审计' },
  { key: '/login-logs', icon: <SafetyOutlined />, label: '登录日志' },
  { key: '/settings', icon: <SettingOutlined />, label: '系统设置' },
];

// 普通员工菜单 - 极简设计
const employeeMenuItems = [
  { key: '/workstation', icon: <DesktopOutlined />, label: 'AI 助手' },
];

// 访客/只读用户菜单
const viewerMenuItems = [
  { key: '/knowledge', icon: <BookOutlined />, label: '知识库' },
  { key: '/settings', icon: <SettingOutlined />, label: '个人设置' },
];

const getMenuItems = (role: UserRole) => {
  switch (role) {
    case 'admin': return adminMenuItems;
    case 'employee': return employeeMenuItems;
    case 'viewer': return viewerMenuItems;
    default: return employeeMenuItems;
  }
};

const getRoleTag = (role: UserRole) => {
  switch (role) {
    case 'admin': return <Tag color="red">管理员</Tag>;
    case 'employee': return <Tag color="blue">员工</Tag>;
    case 'viewer': return <Tag color="gray">访客</Tag>;
    default: return null;
  }
};

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, role, logout } = useAuthStore();
  const menuItems = getMenuItems(role);

  // 页面访问权限控制
  useEffect(() => {
    const path = location.pathname;
    const allowedPaths = menuItems.map(item => item.key);
    if (!allowedPaths.includes(path) && path !== '/') {
      navigate(allowedPaths[0] || '/');
    }
  }, [role, location.pathname]);

  const userMenu = {
    items: [
      { key: 'profile', icon: <UserOutlined />, label: '个人信息' },
      { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
    ],
    onClick: ({ key }: { key: string }) => { if (key === 'logout') logout(); },
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed}
        style={{ background: '#001529' }}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <Typography.Text style={{ color: 'white', fontSize: collapsed ? 14 : 16, fontWeight: 600 }}>
            {collapsed ? 'MA' : '医院多智能体元宇宙'}
          </Typography.Text>
        </div>
        <Menu theme="dark" mode="inline" selectedKeys={[location.pathname]}
          items={menuItems} onClick={({ key }) => navigate(key)} />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', borderBottom: '1px solid #f0f0f0' }}>
          <Dropdown menu={userMenu}>
            <Space style={{ cursor: 'pointer' }}>
              <Avatar size="small" icon={<UserOutlined />} style={{ backgroundColor: role === 'admin' ? '#ff4d4f' : '#1890ff' }} />
              <span>{(user as Record<string, string>)?.real_name || '用户'}</span>
              {getRoleTag(role)}
            </Space>
          </Dropdown>
        </Header>
        <Content style={{ margin: 24, padding: 24, background: '#fff', borderRadius: 8, minHeight: 360 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
