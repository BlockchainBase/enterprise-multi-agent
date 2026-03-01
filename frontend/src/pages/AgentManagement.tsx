import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Button, Tag, Space, Modal, Form, Input, Select, message, Card, Row, Col, Statistic, Tooltip } from 'antd';
import { PlusOutlined, ReloadOutlined, EyeOutlined, DeleteOutlined, RobotOutlined, CheckCircleOutlined, SyncOutlined } from '@ant-design/icons';
import { agentAPI } from '@/api/client';
import type { AgentInfo } from '@/types';

export default function AgentManagement() {
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const fetchAgents = async () => {
    setLoading(true);
    try {
      const res = await agentAPI.list();
      setAgents((res.data || []) as AgentInfo[]);
    } catch { /* ignore */ } finally { setLoading(false); }
  };
  useEffect(() => { fetchAgents(); }, []);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await agentAPI.create(values);
      message.success('Agent创建成功');
      setModalOpen(false);
      form.resetFields();
      fetchAgents();
    } catch { /* ignore */ }
  };

  const handleDelete = async (id: string) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除 Agent ${id} 吗？此操作不可恢复。`,
      okText: '确认删除',
      okType: 'danger',
      onOk: async () => {
        try {
          await agentAPI.delete(id);
          message.success('已删除');
          fetchAgents();
        } catch (e) { message.error((e as Error).message); }
      },
    });
  };

  const handleRestart = async (id: string) => {
    try {
      await agentAPI.restart(id);
      message.success('已重启');
      fetchAgents();
    } catch (e) { message.error((e as Error).message); }
  };

  const activeCount = agents.filter(a => a.status === 'active').length;
  const coordCount = agents.filter(a => a.agent_type === 'coordinator').length;
  const profCount = agents.filter(a => a.agent_type === 'professional').length;

  const statusColor: Record<string, string> = { active: 'green', inactive: 'default', error: 'red', maintenance: 'orange' };
  const typeColor: Record<string, string> = { coordinator: 'purple', professional: 'blue' };

  const columns = [
    { title: 'Agent ID', dataIndex: 'agent_id', key: 'agent_id', width: 180 },
    { title: '名称', dataIndex: 'name', key: 'name', render: (n: string, r: AgentInfo) => <Space><RobotOutlined style={{ color: typeColor[r.agent_type] === 'purple' ? '#722ed1' : '#1890ff' }} />{n}</Space> },
    { title: '类型', dataIndex: 'agent_type', key: 'agent_type', render: (t: string) => <Tag color={typeColor[t] || 'default'}>{t === 'coordinator' ? '🏢 协调' : '👨‍⚕️ 专业'}</Tag> },
    { title: '状态', dataIndex: 'status', key: 'status', render: (s: string) => <Tag color={statusColor[s] || 'default'} icon={s === 'active' ? <CheckCircleOutlined /> : s === 'error' ? <SyncOutlined spin /> : null}>{s}</Tag> },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: '操作', key: 'actions', width: 200, render: (_: unknown, r: AgentInfo) => (
        <Space>
          <Tooltip title="查看详情"><Button type="text" icon={<EyeOutlined />} onClick={() => navigate(`/agents/${r.agent_id}`)} /></Tooltip>
          <Tooltip title="重启Agent"><Button type="text" icon={<ReloadOutlined />} onClick={() => handleRestart(r.agent_id)} /></Tooltip>
          <Tooltip title="删除"><Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(r.agent_id)} /></Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div className="fade-in">
      {/* 统计卡片 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>Agent总数</span>} value={agents.length} prefix={<RobotOutlined style={{ color: '#1890ff' }} />} valueStyle={{ color: '#1890ff', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>活跃Agent</span>} value={activeCount} prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />} valueStyle={{ color: '#52c41a', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>协调Agent</span>} value={coordCount} prefix={<span style={{ fontSize: 20 }}>🏢</span>} valueStyle={{ color: '#722ed1', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>专业Agent</span>} value={profCount} prefix={<span style={{ fontSize: 20 }}>👨‍⚕️</span>} valueStyle={{ color: '#1890ff', fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      <Card 
        title={<><RobotOutlined /> Agent集群管理</>} 
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>新建Agent</Button>}
        style={{ borderRadius: 12 }}
      >
        <Table dataSource={agents} columns={columns} rowKey="agent_id" loading={loading} />
      </Card>

      <Modal 
        title={<><RobotOutlined /> 新建Agent</>} 
        open={modalOpen} 
        onOk={handleCreate} 
        onCancel={() => setModalOpen(false)} 
        destroyOnClose
        width={500}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入Agent名称' }]}>
            <Input placeholder="例如：内科诊断Agent" />
          </Form.Item>
          <Form.Item name="agent_type" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
            <Select 
              placeholder="选择Agent类型"
              options={[
                { value: 'professional', label: '👨‍⚕️ 专业Agent - 医疗、护理、检验等专业工作' },
                { value: 'coordinator', label: '🏢 协调Agent - 任务调度、多Agent协作' },
              ]} 
            />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} placeholder="描述Agent的功能和用途..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
