import { useEffect, useState } from 'react';
import { Card, Row, Col, Tag, Statistic, Timeline, Spin, Typography, Badge } from 'antd';
import { ApartmentOutlined, CheckCircleOutlined, SyncOutlined } from '@ant-design/icons';
import { agentAPI } from '@/api/client';
import type { AgentInfo } from '@/types';

export default function CoordinatorConsole() {
  const [coordinator, setCoordinator] = useState<Record<string, unknown> | null>(null);
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const [coordRes, agentsRes] = await Promise.all([
          agentAPI.get('hospital_coordinator_001'),
          agentAPI.list(),
        ]);
        setCoordinator(coordRes as Record<string, unknown>);
        setAgents((agentsRes.data || []) as AgentInfo[]);
      } catch { /* ignore */ } finally { setLoading(false); }
    };
    fetch();
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  return (
    <div className="fade-in">
      <Card title={<><ApartmentOutlined /> 主协调Agent控制台</>} style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={6}><Statistic title="状态" value={coordinator ? '运行中' : '离线'} valueStyle={{ color: coordinator ? '#52c41a' : '#999' }} prefix={coordinator ? <CheckCircleOutlined /> : <SyncOutlined spin />} /></Col>
          <Col span={6}><Statistic title="管辖Agent" value={agents.filter(a => a.agent_type !== 'coordinator').length} /></Col>
          <Col span={6}><Statistic title="活跃Agent" value={agents.filter(a => a.status === 'active').length} valueStyle={{ color: '#1890ff' }} /></Col>
          <Col span={6}><Statistic title="调度模式" value="轮询" /></Col>
        </Row>
      </Card>
      <Row gutter={16}>
        <Col span={16}>
          <Card title="Agent拓扑">
            <Row gutter={[16, 16]}>
              {agents.map(agent => (
                <Col span={8} key={agent.agent_id}>
                  <Card size="small" style={{ borderLeft: `3px solid ${agent.status === 'active' ? '#52c41a' : '#d9d9d9'}` }}>
                    <Badge status={agent.status === 'active' ? 'success' : 'default'} text={agent.name} />
                    <div style={{ marginTop: 8 }}>
                      <Tag>{agent.agent_type}</Tag>
                      <Tag color={agent.status === 'active' ? 'green' : 'default'}>{agent.status}</Tag>
                    </div>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>{agent.description}</Typography.Text>
                  </Card>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
        <Col span={8}>
          <Card title="协调日志">
            <Timeline items={[
              { color: 'green', children: '系统启动，协调Agent就绪' },
              { color: 'blue', children: '已分配6个Agent到对应岗位' },
              { color: 'blue', children: '所有Agent运行状态正常' },
              { color: 'gray', children: '等待新任务调度...' },
            ]} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
