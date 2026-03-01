import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Row, Col, Card, Statistic, Table, Tag, Spin, List, Timeline, Badge, Progress, Tooltip, Button, Space, Avatar, Typography } from 'antd';
import { 
  RobotOutlined, ThunderboltOutlined, BookOutlined, ApiOutlined, 
  CheckCircleOutlined, ClockCircleOutlined, AlertOutlined, BranchesOutlined,
  ApartmentOutlined, DashboardOutlined, ExclamationCircleOutlined, SyncOutlined,
  CloudServerOutlined, RightOutlined, WarningOutlined, TeamOutlined, ExperimentOutlined,
  MedicineBoxOutlined, ScanOutlined, UserOutlined, SettingOutlined
} from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { agentAPI, monitorAPI, publicAPI, collabAPI, skillAPI, knowledgeAPI, mcpAPI } from '@/api/client';
import type { AgentInfo } from '@/types';

const { Text, Title } = Typography;

const AGENT_TYPE_CONFIG: Record<string, { color: string; gradient: string; icon: React.ReactNode; label: string }> = {
  coordinator: { color: '#722ed1', gradient: 'linear-gradient(135deg, #722ed1 0%, #b37feb 100%)', icon: <BranchesOutlined />, label: '协调' },
  professional: { color: '#1890ff', gradient: 'linear-gradient(135deg, #1890ff 0%, #69c0ff 100%)', icon: <RobotOutlined />, label: '专业' },
};

const QUICK_MENUS = [
  { key: 'agents', icon: <RobotOutlined />, label: 'Agent管理', gradient: 'linear-gradient(135deg, #1890ff 0%, #69c0ff 100%)', path: '/agents', desc: '管理所有Agent' },
  { key: 'skills', icon: <ThunderboltOutlined />, label: '技能中心', gradient: 'linear-gradient(135deg, #722ed1 0%, #b37feb 100%)', path: '/skills', desc: '配置技能' },
  { key: 'knowledge', icon: <BookOutlined />, label: '知识库', gradient: 'linear-gradient(135deg, #52c41a 0%, #95de64 100%)', path: '/knowledge', desc: '知识管理' },
  { key: 'mcp', icon: <ApiOutlined />, label: 'MCP接口', gradient: 'linear-gradient(135deg, #fa8c16 0%, #ffc069 100%)', path: '/mcp', desc: '外部接口' },
  { key: 'logs', icon: <ClockCircleOutlined />, label: '日志审计', gradient: 'linear-gradient(135deg, #eb2f96 0%, #ff85c0 100%)', path: '/logs', desc: '运行日志' },
  { key: 'org', icon: <ApartmentOutlined />, label: '组织架构', gradient: 'linear-gradient(135deg, #13c2c2 0%, #36cfc9 100%)', path: '/organization', desc: '部门员工' },
];

export default function AdminWorkStation() {
  const navigate = useNavigate();
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [skills, setSkills] = useState<any[]>([]);
  const [knowledge, setKnowledge] = useState<any[]>([]);
  const [mcps, setMcps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<string>('');

  const fetchData = async () => {
    try {
      const [agentsRes, statsRes, tasksRes, alertsRes, skillsRes, knowledgeRes, mcpsRes] = await Promise.all([
        agentAPI.list(),
        publicAPI.getStats(),
        collabAPI.listTasks({ page_size: 5 }),
        monitorAPI.getAlerts(),
        skillAPI.list(),
        knowledgeAPI.list(),
        mcpAPI.list(),
      ]);
      setAgents((agentsRes.data || []) as AgentInfo[]);
      setStats(statsRes);
      setTasks((tasksRes.data || []) as any[]);
      setAlerts((alertsRes.data || []) as any[]);
      setSkills((skillsRes.data || []) as any[]);
      setKnowledge((knowledgeRes.data || []) as any[]);
      setMcps((mcpsRes.data || []) as any[]);
      setLastUpdate(new Date().toLocaleTimeString('zh-CN'));
    } catch { /* ignore */ } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  const activeCount = agents.filter(a => a.status === 'active').length;
  const offlineCount = agents.length - activeCount;
  const errorCount = agents.filter(a => a.status === 'error').length;
  const coordinatorCount = agents.filter(a => a.agent_type === 'coordinator').length;
  const professionalCount = agents.filter(a => a.agent_type === 'professional').length;

  // Agent状态饼图
  const agentChart = {
    tooltip: { trigger: 'item' as const, formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 10, left: 'center', itemWidth: 12, itemHeight: 12, textStyle: { fontSize: 11 } },
    series: [{
      type: 'pie',
      radius: ['45%', '70%'],
      center: ['50%', '45%'],
      avoidLabelOverlap: false,
      itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
      label: { show: false },
      emphasis: {
        label: { show: true, fontSize: 14, fontWeight: 'bold' }
      },
      data: [
        { value: activeCount, name: '活跃', itemStyle: { color: '#52c41a' } },
        { value: offlineCount, name: '离线', itemStyle: { color: '#d9d9d9' } },
        { value: errorCount, name: '异常', itemStyle: { color: '#ff4d4f' } },
      ].filter(d => d.value > 0),
    }],
  };

  // Agent类型柱状图
  const typeChart = {
    tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' } },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
    xAxis: { type: 'category' as const, data: ['协调', '专业'], axisLabel: { fontSize: 12 } },
    yAxis: { type: 'value' as const, axisLabel: { fontSize: 11 } },
    series: [{
      type: 'bar',
      barWidth: '50%',
      barRadius: [8, 8, 0, 0],
      data: [
        { value: coordinatorCount, itemStyle: { color: AGENT_TYPE_CONFIG.coordinator.gradient } },
        { value: professionalCount, itemStyle: { color: AGENT_TYPE_CONFIG.professional.gradient } },
      ],
      label: { show: true, position: 'top', color: '#666', fontSize: 12 }
    }],
  };

  const taskColumns = [
    { title: '任务名称', dataIndex: 'title', key: 'title', render: (t: string) => <Text ellipsis style={{ maxWidth: 200 }}>{t || '未命名任务'}</Text> },
    { title: '状态', dataIndex: 'status', key: 'status', render: (s: string) => <Tag color={s === 'completed' ? 'green' : s === 'running' ? 'blue' : 'default'}>{s || 'pending'}</Tag> },
    { title: '优先级', dataIndex: 'priority', key: 'priority', render: (p: string) => <Tag color={p === 'high' ? 'red' : p === 'medium' ? 'orange' : 'default'}>{p || 'normal'}</Tag> },
  ];

  const renderAgentCard = (agent: AgentInfo, index: number) => {
    const isActive = agent.status === 'active';
    const config = AGENT_TYPE_CONFIG[agent.agent_type] || AGENT_TYPE_CONFIG.professional;
    
    return (
      <Card 
        size="small" 
        key={agent.agent_id}
        style={{ 
          marginBottom: 8,
          borderRadius: 12,
          border: 'none',
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
          background: isActive ? 'linear-gradient(135deg, #f6ffed 0%, #fff 100%)' : '#fafafa',
        }}
        hoverable
        onClick={() => navigate(`/agents/${agent.agent_id}`)}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Avatar 
              size={32} 
              style={{ 
                background: config.gradient,
                fontSize: 14
              }}
              icon={config.icon}
            />
            <div>
              <Text strong style={{ fontSize: 13 }}>{agent.name}</Text>
              <div>
                <Tag style={{ fontSize: 10, border: 'none', background: config.color + '20', color: config.color }}>
                  {config.label}
                </Tag>
              </div>
            </div>
          </div>
          <Badge 
            status={isActive ? 'success' : 'default'} 
            text={<Text type="secondary" style={{ fontSize: 11 }}>{isActive ? '活跃' : '离线'}</Text>}
          />
        </div>
      </Card>
    );
  };

  return (
    <div style={{ 
      padding: '0 16px', 
      minHeight: '100%',
      background: 'linear-gradient(180deg, #f0f2f5 0%, #fff 100%)',
    }}>
      {/* 顶部标题栏 */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        padding: '16px 0',
        borderBottom: '1px solid #f0f0f0',
        marginBottom: 16
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: 'linear-gradient(135deg, #1890ff 0%, #69c0ff 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontSize: 18
          }}>
            <DashboardOutlined />
          </div>
          <div>
            <Title level={4} style={{ margin: 0 }}>管理员工作台</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>系统监控 · Agent管理 · 资源配置</Text>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Text type="secondary"><ClockCircleOutlined /> {lastUpdate}</Text>
          <Tag icon={<SyncOutlined spin />} color="blue">自动刷新</Tag>
        </div>
      </div>

      {/* 第一行: 统计卡片 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={8} md={4}>
          <Card 
            size="small" 
            hoverable 
            onClick={() => navigate('/agents')}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(24,144,255,0.12)' }}
          >
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ 
                width: 48, 
                height: 48, 
                borderRadius: 12, 
                background: 'linear-gradient(135deg, #1890ff 0%, #69c0ff 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 8px',
                color: '#fff',
                fontSize: 20
              }}>
                <CloudServerOutlined />
              </div>
              <Statistic 
                title={<span style={{ fontSize: 12, color: '#666' }}>Agent总数</span>} 
                value={agents.length} 
                valueStyle={{ color: '#1890ff', fontSize: 24, fontWeight: 600 }} 
              />
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card 
            size="small" 
            hoverable 
            onClick={() => navigate('/agents')}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(82,196,26,0.12)' }}
          >
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ 
                width: 48, 
                height: 48, 
                borderRadius: 12, 
                background: 'linear-gradient(135deg, #52c41a 0%, #95de64 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 8px',
                color: '#fff',
                fontSize: 20
              }}>
                <CheckCircleOutlined />
              </div>
              <Statistic 
                title={<span style={{ fontSize: 12, color: '#666' }}>活跃Agent</span>} 
                value={activeCount} 
                valueStyle={{ color: '#52c41a', fontSize: 24, fontWeight: 600 }} 
              />
              <Progress 
                percent={agents.length > 0 ? Math.round((activeCount / agents.length) * 100) : 0} 
                size="small" 
                showInfo={false} 
                strokeColor="#52c41a" 
                style={{ marginTop: 4 }}
              />
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card 
            size="small" 
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(250,140,22,0.12)' }}
          >
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ 
                width: 48, 
                height: 48, 
                borderRadius: 12, 
                background: 'linear-gradient(135deg, #fa8c16 0%, #ffc069 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 8px',
                color: '#fff',
                fontSize: 20
              }}>
                <ClockCircleOutlined />
              </div>
              <Statistic 
                title={<span style={{ fontSize: 12, color: '#666' }}>任务总数</span>} 
                value={stats?.total_tasks || 0} 
                valueStyle={{ color: '#fa8c16', fontSize: 24, fontWeight: 600 }} 
              />
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card 
            size="small" 
            hoverable 
            onClick={() => navigate('/skills')}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(114,46,209,0.12)' }}
          >
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ 
                width: 48, 
                height: 48, 
                borderRadius: 12, 
                background: 'linear-gradient(135deg, #722ed1 0%, #b37feb 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 8px',
                color: '#fff',
                fontSize: 20
              }}>
                <ThunderboltOutlined />
              </div>
              <Statistic 
                title={<span style={{ fontSize: 12, color: '#666' }}>Skills</span>} 
                value={skills.length} 
                valueStyle={{ color: '#722ed1', fontSize: 24, fontWeight: 600 }} 
              />
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card 
            size="small" 
            hoverable 
            onClick={() => navigate('/knowledge')}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(82,196,26,0.12)' }}
          >
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ 
                width: 48, 
                height: 48, 
                borderRadius: 12, 
                background: 'linear-gradient(135deg, #52c41a 0%, #95de64 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 8px',
                color: '#fff',
                fontSize: 20
              }}>
                <BookOutlined />
              </div>
              <Statistic 
                title={<span style={{ fontSize: 12, color: '#666' }}>知识库</span>} 
                value={knowledge.length} 
                valueStyle={{ color: '#52c41a', fontSize: 24, fontWeight: 600 }} 
              />
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card 
            size="small" 
            hoverable 
            onClick={() => navigate('/mcp')}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(250,140,22,0.12)' }}
          >
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ 
                width: 48, 
                height: 48, 
                borderRadius: 12, 
                background: 'linear-gradient(135deg, #fa8c16 0%, #ffc069 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 8px',
                color: '#fff',
                fontSize: 20
              }}>
                <ApiOutlined />
              </div>
              <Statistic 
                title={<span style={{ fontSize: 12, color: '#666' }}>MCP</span>} 
                value={mcps.length} 
                valueStyle={{ color: '#fa8c16', fontSize: 24, fontWeight: 600 }} 
              />
            </div>
          </Card>
        </Col>
      </Row>

      {/* 快捷菜单 */}
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        {QUICK_MENUS.map(menu => (
          <Col xs={8} sm={4} key={menu.key}>
            <Card 
              size="small" 
              hoverable 
              onClick={() => navigate(menu.path)} 
              style={{ 
                textAlign: 'center',
                borderRadius: 12,
                border: 'none',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                background: menu.gradient,
                color: '#fff'
              }}
            >
              <div style={{ fontSize: 22, marginBottom: 4, color: '#fff' }}>{menu.icon}</div>
              <div style={{ fontSize: 13, fontWeight: 500, color: '#fff' }}>{menu.label}</div>
              <div style={{ fontSize: 10, opacity: 0.8, color: '#fff' }}>{menu.desc}</div>
            </Card>
          </Col>
        ))}
      </Row>

      {/* 第二行: 图表 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={8}>
          <Card 
            title={<><TeamOutlined /> Agent状态分布</>} 
            size="small" 
            bodyStyle={{ padding: '12px 16px' }}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
          >
            <ReactEChartsCore option={agentChart} style={{ height: 200 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card 
            title={<><RobotOutlined /> Agent类型分布</>} 
            size="small" 
            bodyStyle={{ padding: '12px 16px' }}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
          >
            <ReactEChartsCore option={typeChart} style={{ height: 200 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card 
            title={<><AlertOutlined /> 实时告警</>} 
            size="small"
            extra={<Tag color={alerts.length === 0 ? 'green' : alerts.length > 5 ? 'red' : 'orange'}>{alerts.length === 0 ? '正常' : `${alerts.length}条`}</Tag>}
            bodyStyle={{ padding: '12px' }}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
          >
            {alerts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: '#52c41a' }}>
                <CheckCircleOutlined style={{ fontSize: 36 }} />
                <div style={{ fontSize: 14, marginTop: 8 }}>系统运行正常</div>
                <div style={{ fontSize: 12, color: '#999' }}>暂无告警信息</div>
              </div>
            ) : (
              <List
                size="small"
                dataSource={alerts.slice(0, 4)}
                renderItem={item => (
                  <List.Item style={{ padding: '8px 12px', background: '#fff1f0', borderRadius: 8, marginBottom: 6, border: 'none' }}>
                    <WarningOutlined style={{ color: '#ff4d4f', marginRight: 8 }} />
                    <Text ellipsis style={{ fontSize: 12 }}>{String(item.message || '告警信息')}</Text>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      {/* 第三行: Agent拓扑 + 任务 */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card 
            title={<><BranchesOutlined /> Agent拓扑</>} 
            size="small"
            extra={<Button type="link" size="small" onClick={() => navigate('/agents')}>查看全部 <RightOutlined /></Button>}
            bodyStyle={{ padding: '12px' }}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
          >
            <Row gutter={[8, 8]}>
              {coordinatorCount > 0 && (
                <Col span={24}>
                  <div style={{ 
                    padding: '6px 12px', 
                    background: 'linear-gradient(135deg, #722ed1 0%, #b37feb 100%)', 
                    borderRadius: 8,
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 500,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}>
                    <BranchesOutlined /> 协调Agent ({coordinatorCount})
                  </div>
                </Col>
              )}
              {agents.filter(a => a.agent_type === 'coordinator').map((agent, idx) => (
                <Col span={24} key={agent.agent_id}>
                  {renderAgentCard(agent, idx)}
                </Col>
              ))}
              
              {professionalCount > 0 && (
                <Col span={24} style={{ marginTop: 8 }}>
                  <div style={{ 
                    padding: '6px 12px', 
                    background: 'linear-gradient(135deg, #1890ff 0%, #69c0ff 100%)', 
                    borderRadius: 8,
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 500,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}>
                    <RobotOutlined /> 专业Agent ({professionalCount})
                  </div>
                </Col>
              )}
              {agents.filter(a => a.agent_type === 'professional').slice(0, 3).map((agent, idx) => (
                <Col span={24} key={agent.agent_id}>
                  {renderAgentCard(agent, idx)}
                </Col>
              ))}
              {professionalCount > 3 && (
                <Col span={24}>
                  <Button type="link" size="small" onClick={() => navigate('/agents')}>
                    + 还有 {professionalCount - 3} 个专业Agent...
                  </Button>
                </Col>
              )}
            </Row>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card 
            title={<><ClockCircleOutlined /> 最近任务</>} 
            size="small" 
            extra={<Button type="link" size="small" onClick={() => navigate('/logs')}>查看更多 <RightOutlined /></Button>}
            bodyStyle={{ padding: '12px' }}
            style={{ borderRadius: 16, border: 'none', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
          >
            {tasks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
                <ClockCircleOutlined style={{ fontSize: 36 }} />
                <div style={{ fontSize: 14, marginTop: 8 }}>暂无任务</div>
              </div>
            ) : (
              <Table 
                dataSource={tasks} 
                columns={taskColumns} 
                rowKey="id" 
                pagination={false} 
                size="small" 
              />
            )}
          </Card>
        </Col>
      </Row>

      <div style={{ height: 24 }} />
    </div>
  );
}
