import { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Table, Tag, Spin } from 'antd';
import { RobotOutlined, ThunderboltOutlined, BookOutlined, ApiOutlined, CheckCircleOutlined, ClockCircleOutlined } from '@ant-design/icons';
import ReactEChartsCore from 'echarts-for-react';
import { publicAPI, collabAPI } from '@/api/client';
import type { PlatformStats } from '@/types';

export default function Dashboard() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [tasks, setTasks] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, tasksRes] = await Promise.all([
          publicAPI.getStats(),
          collabAPI.listTasks({ page_size: 5 }),
        ]);
        setStats(statsRes);
        setTasks((tasksRes.data || []) as Record<string, unknown>[]);
      } catch { /* ignore */ } finally { setLoading(false); }
    };
    fetchData();
  }, []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  const agentChart = {
    tooltip: { trigger: 'item' as const },
    series: [{
      type: 'pie', radius: ['50%', '70%'], data: [
        { value: stats?.active_agents || 0, name: '活跃', itemStyle: { color: '#52c41a' } },
        { value: (stats?.total_agents || 0) - (stats?.active_agents || 0), name: '离线', itemStyle: { color: '#d9d9d9' } },
      ],
    }],
  };

  const taskColumns = [
    { title: '任务', dataIndex: 'title', key: 'title' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (s: string) =>
      <Tag color={s === 'completed' ? 'green' : s === 'running' ? 'blue' : 'default'}>{s}</Tag> },
    { title: '优先级', dataIndex: 'priority', key: 'priority', render: (p: string) =>
      <Tag color={p === 'high' ? 'red' : p === 'medium' ? 'orange' : 'default'}>{p}</Tag> },
    { title: '协同等级', dataIndex: 'collab_level', key: 'collab_level' },
  ];

  return (
    <div className="fade-in">
      <Row gutter={[16, 16]}>
        <Col span={6}><Card><Statistic title="Agent总数" value={stats?.total_agents || 0} prefix={<RobotOutlined />} valueStyle={{ color: '#1890ff' }} /></Card></Col>
        <Col span={6}><Card><Statistic title="活跃Agent" value={stats?.active_agents || 0} prefix={<CheckCircleOutlined />} valueStyle={{ color: '#52c41a' }} /></Card></Col>
        <Col span={6}><Card><Statistic title="任务总数" value={stats?.total_tasks || 0} prefix={<ClockCircleOutlined />} valueStyle={{ color: '#fa8c16' }} /></Card></Col>
        <Col span={6}><Card><Statistic title="技能数量" value={stats?.total_skills || 0} prefix={<ThunderboltOutlined />} valueStyle={{ color: '#722ed1' }} /></Card></Col>
      </Row>
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={8}>
          <Card title="Agent状态分布">
            <ReactEChartsCore option={agentChart} style={{ height: 240 }} />
          </Card>
        </Col>
        <Col span={16}>
          <Card title="最近任务">
            <Table dataSource={tasks} columns={taskColumns} rowKey="id" pagination={false} size="small" />
          </Card>
        </Col>
      </Row>
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={12}><Card><Statistic title="知识库" value={stats?.total_knowledge || 0} prefix={<BookOutlined />} /></Card></Col>
        <Col span={12}><Card><Statistic title="MCP接口" value={stats?.total_mcp || 0} prefix={<ApiOutlined />} /></Card></Col>
      </Row>
    </div>
  );
}
