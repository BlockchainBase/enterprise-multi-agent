import { useEffect, useState } from 'react';
import { Card, Row, Col, Tag, Statistic, Timeline, Spin, Typography, Badge, List, Progress, Tooltip } from 'antd';
import { 
  ApartmentOutlined, CheckCircleOutlined, ExclamationCircleOutlined, 
  SyncOutlined, DashboardOutlined, AlertOutlined, ClockCircleOutlined,
  CloudServerOutlined, BranchesOutlined 
} from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { agentAPI, monitorAPI } from '@/api/client';
import type { AgentInfo } from '@/types';

const { Text, Title } = Typography;

const AGENT_TYPE_COLORS: Record<string, string> = {
  coordinator: '#722ed1',
  medical: '#1890ff',
  nursing: '#52c41a',
  lab: '#fa8c16',
  imaging: '#eb2f96',
  pharmacy: '#13c2c2',
  admin: '#faad14',
};

interface AlertItem {
  message?: string;
  level?: string;
}

export default function SystemMonitorConsole() {
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<string>('');

  const fetchData = async () => {
    try {
      const [agentsRes, alertsRes] = await Promise.all([
        agentAPI.list(),
        monitorAPI.getAlerts()
      ]);
      setAgents((agentsRes.data || []) as AgentInfo[]);
      setAlerts((alertsRes.data || []) as AlertItem[]);
      setLastUpdate(new Date().toLocaleTimeString('zh-CN'));
    } catch { /* ignore */ }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (agents.length > 0) setLoading(false);
  }, [agents]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  const activeCount = agents.filter(a => a.status === 'active').length;
  const inactiveCount = agents.filter(a => a.status === 'inactive').length;
  const errorCount = agents.filter(a => a.status === 'error').length;
  
  // Agent类型按实际数据库字段过滤
  const coordinatorCount = agents.filter(a => a.agent_type === 'coordinator').length;
  const medicalCount = agents.filter(a => a.agent_type === 'professional').length; // 专业人员Agent
  const nursingCount = agents.filter(a => a.name?.includes('护理')).length; // 通过名称判断
  const labCount = agents.filter(a => a.name?.includes('检验')).length;
  const imagingCount = agents.filter(a => a.name?.includes('影像')).length;

  const statusChart = {
    tooltip: { trigger: 'item' as const, formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 10, left: 'center' },
    series: [{
      type: 'pie',
      radius: ['40%', '65%'],
      center: ['50%', '45%'],
      avoidLabelOverlap: true,
      itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 },
      label: { show: false },
      emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' } },
      data: [
        { value: activeCount, name: '活跃', itemStyle: { color: '#52c41a' } },
        { value: inactiveCount, name: '离线', itemStyle: { color: '#d9d9d9' } },
        { value: errorCount, name: '异常', itemStyle: { color: '#ff4d4f' } },
      ].filter(d => d.value > 0),
    }],
  };

  const typeChart = {
    tooltip: { trigger: 'axis' as const, axisPointer: { type: 'shadow' } },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category' as const, data: ['协调', '医疗', '护理', '检验', '影像'], axisTick: { alignWithLabel: true } },
    yAxis: { type: 'value' as const },
    series: [{
      type: 'bar',
      barWidth: '50%',
      data: [
        { value: coordinatorCount, itemStyle: { color: AGENT_TYPE_COLORS.coordinator } },
        { value: medicalCount, itemStyle: { color: AGENT_TYPE_COLORS.medical } },
        { value: nursingCount, itemStyle: { color: AGENT_TYPE_COLORS.nursing } },
        { value: labCount, itemStyle: { color: AGENT_TYPE_COLORS.lab } },
        { value: imagingCount, itemStyle: { color: AGENT_TYPE_COLORS.imaging } },
      ],
    }],
  };

  // 按Agent名称关键词分类（与图表统计一致）
  const coordinators = agents.filter(a => a.agent_type === 'coordinator');
  const medicalAgents = agents.filter(a => a.agent_type === 'professional' && !a.name?.includes('护理') && !a.name?.includes('检验') && !a.name?.includes('影像') && !a.name?.includes('药剂') && !a.name?.includes('财务') && !a.name?.includes('医务'));
  const nursingAgents = agents.filter(a => a.name?.includes('护理'));
  const labAgents = agents.filter(a => a.name?.includes('检验'));
  const imagingAgents = agents.filter(a => a.name?.includes('影像'));

  const renderAgentCard = (agent: AgentInfo) => (
    <Card 
      size="small" 
      key={agent.agent_id}
      style={{ 
        borderLeft: `4px solid ${agent.status === 'active' ? '#52c41a' : agent.status === 'error' ? '#ff4d4f' : '#d9d9d9'}`,
        marginBottom: 8,
        transition: 'all 0.3s',
      }}
      hoverable
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Badge 
            status={agent.status === 'active' ? 'success' : agent.status === 'error' ? 'error' : 'default'} 
            text={<Text strong style={{ fontSize: 13 }}>{agent.name}</Text>} 
          />
          <div style={{ marginTop: 4 }}>
            <Tag color={AGENT_TYPE_COLORS[agent.agent_type] || '#1890ff'} style={{ fontSize: 10 }}>
              {agent.agent_type}
            </Tag>
            <Tag color={agent.status === 'active' ? 'green' : 'default'} style={{ fontSize: 10 }}>
              {agent.status}
            </Tag>
          </div>
        </div>
        <Tooltip title={agent.description}>
          <BranchesOutlined style={{ color: '#999', fontSize: 14 }} />
        </Tooltip>
      </div>
    </Card>
  );

  const coordLogs = [
    { color: 'green', children: `${lastUpdate} - 系统运行正常` },
    { color: 'blue', children: `已管理 ${agents.length} 个Agent实例` },
    { color: 'blue', children: `活跃Agent: ${activeCount}个 | 异常: ${errorCount}个` },
    { color: 'gray', children: '等待新任务调度...' },
  ];

  return (
    <div className="fade-in" style={{ padding: '0 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>
          <DashboardOutlined /> 系统监控台
        </Title>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Text type="secondary">
            <ClockCircleOutlined /> 最后更新: {lastUpdate}
          </Text>
          <Tag icon={<SyncOutlined spin />} color="blue">实时监控</Tag>
        </div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card size="small">
            <Statistic 
              title="Agent总数" 
              value={agents.length} 
              prefix={<CloudServerOutlined style={{ color: '#1890ff' }} />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card size="small">
            <Statistic 
              title="活跃Agent" 
              value={activeCount} 
              prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
            <Progress percent={Math.round((activeCount / agents.length) * 100)} size="small" showInfo={false} strokeColor="#52c41a" />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card size="small">
            <Statistic 
              title="离线Agent" 
              value={inactiveCount} 
              prefix={<SyncOutlined style={{ color: '#d9d9d9' }} />}
              valueStyle={{ color: '#d9d9d9' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card size="small">
            <Statistic 
              title="异常Agent" 
              value={errorCount} 
              prefix={<ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />}
              valueStyle={{ color: errorCount > 0 ? '#ff4d4f' : '#52c41a' }}
            />
            {errorCount > 0 && <AlertOutlined style={{ color: '#ff4d4f', marginLeft: 8 }} />}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={8}>
          <Card title="Agent状态分布" size="small" bodyStyle={{ padding: '8px 12px' }}>
            <ReactEChartsCore option={statusChart} style={{ height: 220 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Agent类型分布" size="small" bodyStyle={{ padding: '8px 12px' }}>
            <ReactEChartsCore option={typeChart} style={{ height: 220 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title={<><ApartmentOutlined /> 协调日志</>} size="small" extra={<Tag color="purple">主协调</Tag>}>
            <Timeline items={coordLogs} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24}>
          <Card 
            title={<><BranchesOutlined /> Agent拓扑结构</>} 
            size="small"
            extra={
              <div style={{ display: 'flex', gap: 8 }}>
                <Tag color={AGENT_TYPE_COLORS.coordinator}>协调 {coordinatorCount}</Tag>
                <Tag color={AGENT_TYPE_COLORS.medical}>医疗 {medicalCount}</Tag>
                <Tag color={AGENT_TYPE_COLORS.nursing}>护理 {nursingCount}</Tag>
                <Tag color={AGENT_TYPE_COLORS.lab}>检验 {labCount}</Tag>
                <Tag color={AGENT_TYPE_COLORS.imaging}>影像 {imagingCount}</Tag>
              </div>
            }
          >
            {coordinators.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <Text type="secondary" style={{ marginBottom: 8, display: 'block' }}>
                  <ApartmentOutlined /> 主协调层
                </Text>
                <Row gutter={[8, 8]}>{coordinators.map(renderAgentCard)}</Row>
              </div>
            )}
            <Row gutter={[16, 8]}>
              {medicalAgents.length > 0 && (
                <Col xs={24} md={12} xl={6}>
                  <div style={{ marginBottom: 8 }}><Tag color={AGENT_TYPE_COLORS.medical}>🏥 医疗层</Tag></div>
                  {medicalAgents.map(renderAgentCard)}
                </Col>
              )}
              {nursingAgents.length > 0 && (
                <Col xs={24} md={12} xl={6}>
                  <div style={{ marginBottom: 8 }}><Tag color={AGENT_TYPE_COLORS.nursing}>👩‍⚕️ 护理层</Tag></div>
                  {nursingAgents.map(renderAgentCard)}
                </Col>
              )}
              {labAgents.length > 0 && (
                <Col xs={24} md={12} xl={6}>
                  <div style={{ marginBottom: 8 }}><Tag color={AGENT_TYPE_COLORS.lab}>🔬 检验层</Tag></div>
                  {labAgents.map(renderAgentCard)}
                </Col>
              )}
              {imagingAgents.length > 0 && (
                <Col xs={24} md={12} xl={6}>
                  <div style={{ marginBottom: 8 }}><Tag color={AGENT_TYPE_COLORS.imaging}>🩻 影像层</Tag></div>
                  {imagingAgents.map(renderAgentCard)}
                </Col>
              )}
            </Row>
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginTop: 16, marginBottom: 16 }}>
        <Col span={24}>
          <Card 
            title={<><AlertOutlined /> 实时告警</>} 
            size="small"
            extra={<span style={{ fontWeight: 'bold' }}>{alerts.length === 0 ? '✓ 无告警' : `⚠ ${alerts.length} 条告警`}</span>}
          >
            {alerts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: '#52c41a' }}>
                <CheckCircleOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                <div style={{ fontSize: 16 }}>系统运行正常，无告警信息</div>
              </div>
            ) : (
              <List
                dataSource={alerts}
                renderItem={(item, index) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={<ExclamationCircleOutlined style={{ color: '#faad14', fontSize: 20 }} />}
                      title={`告警 #${index + 1}`}
                      description={String(item.message || '未知告警')}
                    />
                    <Tag color="red">{item.level || 'warning'}</Tag>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
