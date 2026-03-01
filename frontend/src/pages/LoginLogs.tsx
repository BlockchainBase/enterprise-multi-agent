import { useEffect, useState } from 'react';
import { Card, Table, Tag, Select, Input, Space, Button, Row, Col, Statistic, Avatar } from 'antd';
import { SafetyOutlined, SearchOutlined, CheckCircleOutlined, CloseCircleOutlined, UserOutlined } from '@ant-design/icons';
import { loginLogAPI } from '@/api/client';

const { Search } = Input;

interface LoginLog {
  id: number;
  user_id: number;
  username: string;
  ip: string;
  user_agent: string;
  status: string;
  message: string;
  created_at: string;
}

export default function LoginLogs() {
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState<string | undefined>();

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const r = await loginLogAPI.list({ page, page_size: 20, username, status });
      setLogs(r.logs || []);
      setTotal(r.total);
    } catch (err) {
      console.error('Failed to fetch login logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, username, status]);

  const stats = {
    success: logs.filter(l => l.status === 'success').length,
    failed: logs.filter(l => l.status === 'failed').length,
  };

  const columns = [
    { title: '时间', dataIndex: 'created_at', key: 'created_at', width: 180, render: (text: string) => new Date(text).toLocaleString('zh-CN') },
    { title: '用户', dataIndex: 'username', key: 'username', width: 120, render: (u: string) => <Space><Avatar size="small" style={{ backgroundColor: '#1890ff' }}>{u[0]}</Avatar>{u}</Space> },
    { title: '状态', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color={s === 'success' ? 'green' : 'red'} icon={s === 'success' ? <CheckCircleOutlined /> : <CloseCircleOutlined />}>{s === 'success' ? '✅ 成功' : '❌ 失败'}</Tag> },
    { title: 'IP地址', dataIndex: 'ip', key: 'ip', width: 140, render: (ip: string) => <code style={{ fontSize: 12 }}>{ip}</code> },
    { title: '原因', dataIndex: 'message', key: 'message', ellipsis: true },
    { title: 'User-Agent', dataIndex: 'user_agent', key: 'user_agent', ellipsis: true, width: 200 },
  ];

  return (
    <div className="fade-in">
      {/* 统计 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>登录记录</span>} value={total} prefix={<SafetyOutlined style={{ color: '#1890ff' }} />} valueStyle={{ color: '#1890ff', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>成功登录</span>} value={stats.success} prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />} valueStyle={{ color: '#52c41a', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>失败登录</span>} value={stats.failed} prefix={<CloseCircleOutlined style={{ color: '#ff4d4f' }} />} valueStyle={{ color: '#ff4d4f', fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      <Card 
        title={<><SafetyOutlined /> 登录日志</>}
        extra={
          <Space>
            <Search
              placeholder="搜索用户名"
              allowClear
              onSearch={(v) => { setUsername(v || ''); setPage(1); }}
              style={{ width: 200 }}
            />
            <Select
              placeholder="登录状态"
              allowClear
              style={{ width: 130 }}
              value={status}
              onChange={(v) => { setStatus(v); setPage(1); }}
              options={[
                { value: 'success', label: '✅ 成功' },
                { value: 'failed', label: '❌ 失败' },
              ]}
            />
          </Space>
        }
        style={{ borderRadius: 12 }}
      >
        <Table
          dataSource={logs}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            total,
            pageSize: 20,
            onChange: setPage,
            showTotal: (t) => `共 ${t} 条`,
            showSizeChanger: false,
          }}
          scroll={{ x: 800 }}
        />
      </Card>
    </div>
  );
}
