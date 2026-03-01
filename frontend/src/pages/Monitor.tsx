import { useEffect, useState } from 'react';
import { Card, Row, Col, Tag, Badge, List, Spin, Typography } from 'antd';
import { MonitorOutlined, CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { monitorAPI, agentAPI } from '@/api/client';
import type { AgentInfo } from '@/types';

export default function Monitor() {
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [alerts, setAlerts] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const [agentsRes, alertsRes] = await Promise.all([agentAPI.list(), monitorAPI.getAlerts()]);
        setAgents((agentsRes.data || []) as AgentInfo[]);
        setAlerts((alertsRes.data || []) as Record<string, unknown>[]);
      } catch {} finally { setLoading(false); }
    };
    fetch();
    const interval = setInterval(fetch, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  const statusChart = {
    tooltip: { trigger: 'item' as const },
    series: [{ type: 'pie', radius: '60%', data: [
      { value: agents.filter(a => a.status === 'active').length, name: '活跃', itemStyle: { color: '#52c41a' } },
      { value: agents.filter(a => a.status === 'inactive').length, name: '离线', itemStyle: { color: '#d9d9d9' } },
      { value: agents.filter(a => a.status === 'error').length, name: '异常', itemStyle: { color: '#ff4d4f' } },
    ]}],
  };

  return (
    <div className="fade-in">
      <Typography.Title level={4}><MonitorOutlined /> 监控中心</Typography.Title>
      <Row gutter={[16, 16]}>
        {agents.map(agent => (
          <Col span={6} key={agent.agent_id}>
            <Card size="small" style={{ borderLeft: `4px solid ${agent.status === 'active' ? '#52c41a' : agent.status === 'error' ? '#ff4d4f' : '#d9d9d9'}` }}>
              <Badge status={agent.status === 'active' ? 'success' : agent.status === 'error' ? 'error' : 'default'} text={<strong>{agent.name}</strong>} />
              <div style={{ marginTop: 4 }}><Tag>{agent.agent_id}</Tag></div>
            </Card>
          </Col>
        ))}
      </Row>
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={12}><Card title="Agent状态分布"><ReactEChartsCore option={statusChart} style={{ height: 250 }} /></Card></Col>
        <Col span={12}>
          <Card title="告警列表">
            {alerts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: '#52c41a' }}><CheckCircleOutlined style={{ fontSize: 32 }} /><div>暂无告警</div></div>
            ) : (
              <List dataSource={alerts} renderItem={item => <List.Item><ExclamationCircleOutlined style={{ color: '#faad14' }} /> {String(item.message || '未知告警')}</List.Item>} />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
