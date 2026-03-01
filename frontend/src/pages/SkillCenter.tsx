import { useEffect, useState } from 'react';
import { Card, Row, Col, Tag, Button, Modal, Form, Input, Select, message, Statistic, Tooltip, Empty } from 'antd';
import { ThunderboltOutlined, PlusOutlined, MedicineBoxOutlined, ExperimentOutlined, ToolOutlined } from '@ant-design/icons';
import { skillAPI } from '@/api/client';
import type { SkillInfo } from '@/types';

const DEPT_COLORS: Record<string, string> = {
  internal: '#1890ff', surgical: '#52c41a', pediatrics: '#fa8c16', 
  nursing: '#722ed1', lab: '#eb2f96', imaging: '#13c2c2', 
  pharmacy: '#faad14', admin: '#ff4d4f', finance: '#2f54eb'
};

const getDeptColor = (config: Record<string, unknown>) => {
  const dept = config?.dept as string;
  return DEPT_COLORS[dept] || '#1890ff';
};

export default function SkillCenter() {
  const [skills, setSkills] = useState<SkillInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const fetchSkills = async () => {
    try { const r = await skillAPI.list(); setSkills((r.data || []) as SkillInfo[]); } catch {} finally { setLoading(false); }
  };
  useEffect(() => { fetchSkills(); }, []);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      await skillAPI.create(values);
      message.success('技能创建成功');
      setModalOpen(false); form.resetFields(); fetchSkills();
    } catch {}
  };

  if (loading) return <Card loading />;

  return (
    <div className="fade-in">
      {/* 统计 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>技能总数</span>} value={skills.length} prefix={<ThunderboltOutlined style={{ color: '#722ed1' }} />} valueStyle={{ color: '#722ed1', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>原子技能</span>} value={skills.filter(s => s.skill_type === 'atomic').length} prefix={<ToolOutlined style={{ color: '#1890ff' }} />} valueStyle={{ color: '#1890ff', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>组合技能</span>} value={skills.filter(s => s.skill_type === 'composite').length} prefix={<MedicineBoxOutlined style={{ color: '#52c41a' }} />} valueStyle={{ color: '#52c41a', fontWeight: 600 }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" style={{ borderRadius: 12 }}>
            <Statistic title={<span style={{ color: '#666' }}>活跃技能</span>} value={skills.filter(s => s.status === 'active').length} prefix={<ExperimentOutlined style={{ color: '#fa8c16' }} />} valueStyle={{ color: '#fa8c16', fontWeight: 600 }} />
          </Card>
        </Col>
      </Row>

      {/* 技能卡片 */}
      <Card 
        title={<><ThunderboltOutlined /> 技能中心</>} 
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>新建技能</Button>}
        style={{ borderRadius: 12 }}
      >
        {skills.length === 0 ? (
          <Empty description="暂无技能，请先创建" />
        ) : (
          <Row gutter={[16, 16]}>
            {skills.map(skill => {
              const color = getDeptColor(skill.config as Record<string, unknown> || {});
              return (
                <Col span={8} key={skill.id}>
                  <Card 
                    size="small" 
                    hoverable 
                    style={{ borderTop: `3px solid ${color}`, borderRadius: 12 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, alignItems: 'center' }}>
                      <strong style={{ fontSize: 15 }}>{skill.name}</strong>
                      <Tag color={skill.skill_type === 'atomic' ? 'blue' : 'purple'}>
                        {skill.skill_type === 'atomic' ? '🔧 原子' : '🔗 组合'}
                      </Tag>
                    </div>
                    <div style={{ color: '#888', fontSize: 12, marginBottom: 8 }}>{skill.skill_id}</div>
                    <div style={{ marginBottom: 8 }}>
                      <Tag color={skill.status === 'active' ? 'green' : 'default'}>
                        {skill.status === 'active' ? '✅ 启用' : '❌ 禁用'}
                      </Tag>
                    </div>
                    <Tooltip title={JSON.stringify(skill.config) !== '{}' ? JSON.stringify(skill.config) : '无配置'}>
                      <Tag color="default">⚙️ 配置</Tag>
                    </Tooltip>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </Card>

      <Modal 
        title={<><ThunderboltOutlined /> 新建技能</>} 
        open={modalOpen} 
        onOk={handleCreate} 
        onCancel={() => setModalOpen(false)}
        width={500}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="技能名称" rules={[{ required: true, message: '请输入技能名称' }]}>
            <Input placeholder="例如：内科患者查询" />
          </Form.Item>
          <Form.Item name="skill_type" label="技能类型" rules={[{ required: true }]}>
            <Select 
              placeholder="选择类型"
              options={[
                { value: 'atomic', label: '🔧 原子技能 - 单一功能，如查询、执行' },
                { value: 'composite', label: '🔗 组合技能 - 多个原子技能的组合' },
              ]} 
            />
          </Form.Item>
          <Form.Item name="skill_id" label="技能ID">
            <Input placeholder="例如：sk_internal_patient_query" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="描述此技能的用途..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
