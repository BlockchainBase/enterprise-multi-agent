import { useEffect, useState } from 'react';
import { Card, Table, Button, Tag, Modal, Form, Input, Select, InputNumber, message, Row, Col, Statistic, Empty, Tooltip } from 'antd';
import { ApiOutlined, PlusOutlined, CheckCircleOutlined, KeyOutlined, GlobalOutlined, WarningOutlined } from '@ant-design/icons';
import { mcpAPI } from '@/api/client';
import type { MCPInterface } from '@/types';

const AUTH_TYPE_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  token: { icon: <KeyOutlined />, color: 'blue', label: '🔑 Token' },
  oauth2: { icon: <KeyOutlined />, color: 'green', label: '🔐 OAuth2' },
  apikey: { icon: <KeyOutlined />, color: 'purple', label: '🔒 API Key' },
  basic: { icon: <KeyOutlined />, color: 'orange', label: '👤 Basic Auth' },
};

const getAuthTag = (authConfig: Record<string, unknown> | undefined) => {
  const type = authConfig?.type as string || 'unknown';
  const config = AUTH_TYPE_CONFIG[type];
  if (config) {
    return <Tag color={config.color} icon={config.icon}>{config.label}</Tag>;
  }
  return <Tag>{type}</Tag>;
};

export default function MCPCenter() {
  const [items, setItems] = useState<MCPInterface[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const fetchData = async () => {
    try { const r = await mcpAPI.list(); setItems((r.data || []) as MCPInterface[]); } catch {} finally { setLoading(false); }
  };
  useEffect(() => { fetchData(); }, []);

  const columns = [
    { title: '接口名称', dataIndex: 'name', key: 'name', render: (n: string) => <Tooltip title={n}><span style={{ fontWeight: 500 }}>🔗 {n}</span></Tooltip> },
    { title: '端点', dataIndex: 'endpoint', key: 'endpoint', ellipsis: true, render: (e: string) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{e}</span> },
    { title: '认证方式', key: 'auth_config', render: (_: unknown, record: MCPInterface) => getAuthTag(record.auth_config as Record<string, unknown> | undefined) },
    { title: '速率限制', dataIndex: 'rate_limit', key: 'rate_limit', render: (r: number) => r ? <Tag color="default">⚡ {r} req/s</Tag> : <Tag>无限制</Tag> },
    { title: '状态', dataIndex: 'status', key: 'status', render: (s: string) => <Tag color={s === 'active' ? 'green' : 'default'} icon={s === 'active' ? <CheckCircleOutlined /> : <WarningOutlined />}>{s === 'active' ? '✅ 活跃' : '❌ 禁用'}</Tag> },
  ];

  const stats = {
    total: items.length,
    active: items.filter(i => i.status === 'active').length,
    authTypes: new Set(items.map(i => i.auth_config?.type).filter(Boolean)).size,
  };

  return (
    <div className="fade-in">
      {/* 统计 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>MCP接口</span>} value={items.length} prefix={<ApiOutlined style={{ color: '#1890ff' }} />} valueStyle={{ color: '#1890ff', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>活跃接口</span>} value={stats.active} prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />} valueStyle={{ color: '#52c41a', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>认证类型</span>} value={stats.authTypes} prefix={<KeyOutlined style={{ color: '#722ed1' }} />} valueStyle={{ color: '#722ed1', fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      <Card 
        title={<><ApiOutlined /> MCP接口中心</>} 
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>注册接口</Button>}
        style={{ borderRadius: 12 }}
      >
        {items.length === 0 ? (
          <Empty description="暂无MCP接口，请先注册" />
        ) : (
          <Table dataSource={items} columns={columns} rowKey="id" loading={loading} />
        )}
      </Card>

      <Modal 
        title={<><ApiOutlined /> 注册MCP接口</>} 
        open={modalOpen} 
        onOk={() => { form.validateFields().then(v => { 
          const payload = { 
            ...v, 
            auth_config: { type: v.auth_type || 'token' }, 
            rate_limit: v.rate_limit || 100 
          }; 
          delete payload.auth_type; 
          mcpAPI.create(payload).then(() => { 
            message.success('注册成功'); 
            setModalOpen(false); 
            form.resetFields(); 
            fetchData(); 
          }); 
        }); }} 
        onCancel={() => setModalOpen(false)}
        width={550}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="接口名称" rules={[{ required: true, message: '请输入接口名称' }]}>
            <Input placeholder="例如：卫宁健康HIS系统" />
          </Form.Item>
          <Form.Item name="endpoint" label="端点URL" rules={[{ required: true, message: '请输入端点URL' }]}>
            <Input placeholder="https://api.example.com/v1" />
          </Form.Item>
          <Form.Item name="auth_type" label="认证方式">
            <Select 
              placeholder="选择认证方式"
              options={[
                { value: 'token', label: '🔑 Token认证' },
                { value: 'oauth2', label: '🔐 OAuth2认证' },
                { value: 'apikey', label: '🔒 API Key认证' },
                { value: 'basic', label: '👤 Basic认证' },
              ]}
            />
          </Form.Item>
          <Form.Item name="rate_limit" label="速率限制 (req/s)">
            <InputNumber min={1} max={10000} style={{ width: '100%' }} placeholder="100" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
