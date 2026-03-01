import { useEffect, useState } from 'react';
import { Card, Table, Tag, Select, Space, Button, Row, Col, Statistic } from 'antd';
import { FileTextOutlined, DownloadOutlined, InfoCircleOutlined, WarningOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { logAPI } from '@/api/client';
import type { AgentRunLog } from '@/types';

const LEVEL_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  info: { icon: <InfoCircleOutlined />, color: 'blue', label: 'ℹ️ Info' },
  warn: { icon: <WarningOutlined />, color: 'orange', label: '⚠️ Warn' },
  error: { icon: <CloseCircleOutlined />, color: 'red', label: '❌ Error' },
  debug: { icon: <InfoCircleOutlined />, color: 'default', label: '🔍 Debug' },
};

export default function Logs() {
  const [logs, setLogs] = useState<AgentRunLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [level, setLevel] = useState<string | undefined>();

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: '20' };
      if (level) params.level = level;
      const r = await logAPI.list(params);
      setLogs((r.data || []) as AgentRunLog[]);
      setTotal(r.total);
    } catch {} finally { setLoading(false); }
  };
  useEffect(() => { fetchLogs(); }, [page, level]);

  const getLevelTag = (l: string) => {
    const config = LEVEL_CONFIG[l];
    if (config) {
      return <Tag color={config.color} icon={config.icon}>{config.label}</Tag>;
    }
    return <Tag>{l}</Tag>;
  };

  const columns = [
    { title: '时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
    { title: '级别', dataIndex: 'level', key: 'level', width: 100, render: (l: string) => getLevelTag(l) },
    { title: 'Agent', dataIndex: 'agent_id', key: 'agent_id', width: 160, render: (a: string) => <Tag color="purple">🤖 {a}</Tag> },
    { title: '操作', dataIndex: 'action', key: 'action', width: 120 },
    { title: '详情', dataIndex: 'detail', key: 'detail', ellipsis: true },
  ];

  const stats = {
    total: logs.length,
    error: logs.filter(l => l.level === 'error').length,
    warn: logs.filter(l => l.level === 'warn').length,
  };

  return (
    <div className="fade-in">
      {/* 统计 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>日志总数</span>} value={total} prefix={<FileTextOutlined style={{ color: '#1890ff' }} />} valueStyle={{ color: '#1890ff', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>错误</span>} value={stats.error} prefix={<CloseCircleOutlined style={{ color: '#ff4d4f' }} />} valueStyle={{ color: '#ff4d4f', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>警告</span>} value={stats.warn} prefix={<WarningOutlined style={{ color: '#faad14' }} />} valueStyle={{ color: '#faad14', fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      <Card 
        title={<><FileTextOutlined /> 运行日志</>}
        extra={
          <Space>
            <Select placeholder="日志级别" allowClear style={{ width: 130 }} value={level} onChange={setLevel}
              options={[
                { value: 'info', label: 'ℹ️ Info' },
                { value: 'warn', label: '⚠️ Warn' },
                { value: 'error', label: '❌ Error' },
              ]} 
            />
            <Button icon={<DownloadOutlined />}>导出</Button>
          </Space>
        }
        style={{ borderRadius: 12 }}
      >
        <Table dataSource={logs} columns={columns} rowKey="id" loading={loading}
          pagination={{ current: page, total, pageSize: 20, onChange: setPage, showTotal: (t) => `共 ${t} 条` }} />
      </Card>
    </div>
  );
}
