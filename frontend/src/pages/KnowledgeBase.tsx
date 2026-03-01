import { useEffect, useState } from 'react';
import { Card, Table, Button, Tag, Modal, Form, Input, Select, message, Row, Col, Statistic, Empty, Tooltip } from 'antd';
import { BookOutlined, PlusOutlined, ExperimentOutlined, ScanOutlined, MedicineBoxOutlined, ToolOutlined, TeamOutlined, DollarOutlined } from '@ant-design/icons';
import { knowledgeAPI } from '@/api/client';
import type { KnowledgeBase as KB } from '@/types';

const CATEGORY_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  medical_lab: { icon: <ExperimentOutlined />, color: 'red', label: '🔬 检验知识' },
  medical_imaging: { icon: <ScanOutlined />, color: 'orange', label: '🩻 影像知识' },
  medical_pharmacy: { icon: <MedicineBoxOutlined />, color: 'purple', label: '💊 药学知识' },
  medical_internal: { icon: <ToolOutlined />, color: 'blue', label: '🩺 内科知识' },
  medical_surgical: { icon: <ToolOutlined />, color: 'cyan', label: '✋ 外科知识' },
  medical_nursing: { icon: <TeamOutlined />, color: 'green', label: '👩‍⚕️ 护理知识' },
  medical_admin: { icon: <TeamOutlined />, color: 'magenta', label: '📋 医务管理' },
  medical_finance: { icon: <DollarOutlined />, color: 'gold', label: '💰 财务知识' },
};

const CATEGORY_OPTIONS = Object.entries(CATEGORY_CONFIG).map(([value, config]) => ({
  value,
  label: config.label,
}));

export default function KnowledgeBasePage() {
  const [items, setItems] = useState<KB[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [form] = Form.useForm();

  const fetchData = async () => {
    try { 
      const params: Record<string, string> = {};
      if (categoryFilter) params.category = categoryFilter;
      const r = await knowledgeAPI.list(params); 
      setItems((r.data || []) as KB[]); 
    } catch {} finally { setLoading(false); }
  };
  useEffect(() => { fetchData(); }, [categoryFilter]);

  const getCategoryTag = (c: string) => {
    const config = CATEGORY_CONFIG[c];
    if (config) {
      return <Tag color={config.color} icon={config.icon}>{config.label}</Tag>;
    }
    return <Tag>{c}</Tag>;
  };

  const columns = [
    { title: '标题', dataIndex: 'title', key: 'title', width: 250, render: (t: string) => <Tooltip title={t}><span style={{ fontWeight: 500 }}>{t}</span></Tooltip> },
    { title: '分类', dataIndex: 'category', key: 'category', render: (c: string) => getCategoryTag(c), width: 130 },
    { title: '内容预览', dataIndex: 'content', key: 'content', ellipsis: true },
  ];

  const stats = {
    total: items.length,
    medical: items.filter(i => i.category?.startsWith('medical')).length,
    other: items.filter(i => !i.category?.startsWith('medical')).length,
  };

  return (
    <div className="fade-in">
      {/* 统计 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>知识条目</span>} value={items.length} prefix={<BookOutlined style={{ color: '#1890ff' }} />} valueStyle={{ color: '#1890ff', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>医学知识</span>} value={stats.medical} prefix={<MedicineBoxOutlined style={{ color: '#52c41a' }} />} valueStyle={{ color: '#52c41a', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>知识分类</span>} value={new Set(items.map(i => i.category)).size} prefix={<BookOutlined style={{ color: '#722ed1' }} />} valueStyle={{ color: '#722ed1', fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      <Card 
        title={<><BookOutlined /> 知识库</>} 
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>新建知识</Button>}
        style={{ borderRadius: 12 }}
      >
        {/* 分类筛选 */}
        <div style={{ marginBottom: 16 }}>
          <Select
            placeholder="筛选分类"
            allowClear
            style={{ width: 200 }}
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={CATEGORY_OPTIONS}
          />
        </div>

        {items.length === 0 ? (
          <Empty description="暂无知识条目" />
        ) : (
          <Table dataSource={items} columns={columns} rowKey="id" loading={loading} />
        )}
      </Card>

      <Modal 
        title={<><BookOutlined /> 新建知识</>} 
        open={modalOpen} 
        onOk={() => { form.validateFields().then(v => { knowledgeAPI.create(v).then(() => { message.success('创建成功'); setModalOpen(false); form.resetFields(); fetchData(); }); }); }} 
        onCancel={() => setModalOpen(false)}
        width={600}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder="例如：血常规检验指标解读" />
          </Form.Item>
          <Form.Item name="category" label="分类" rules={[{ required: true }]}>
            <Select 
              placeholder="选择分类"
              options={CATEGORY_OPTIONS}
            />
          </Form.Item>
          <Form.Item name="content" label="内容">
            <Input.TextArea rows={6} placeholder="输入知识内容..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
