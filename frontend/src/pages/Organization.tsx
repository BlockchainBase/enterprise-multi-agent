import { useEffect, useState } from 'react';
import { Card, Tree, Table, Button, Modal, Form, Input, Select, message, Row, Col, Tag, Tabs, Statistic, Avatar, Space } from 'antd';
import { PlusOutlined, TeamOutlined, UserOutlined, BankOutlined, IdcardOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { orgAPI, agentAPI, userAPI } from '@/api/client';
import type { SysOrg, SysPost, AgentInfo, SysUser } from '@/types';

export default function Organization() {
  const [orgs, setOrgs] = useState<SysOrg[]>([]);
  const [posts, setPosts] = useState<SysPost[]>([]);
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [users, setUsers] = useState<SysUser[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<number | null>(null);
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [orgForm] = Form.useForm();
  const [postForm] = Form.useForm();

  useEffect(() => {
    orgAPI.listOrgs().then(r => setOrgs((r.data || []) as SysOrg[])).catch(() => {});
    orgAPI.listPosts().then(r => setPosts((r.data || []) as SysPost[])).catch(() => {});
    agentAPI.list().then(r => setAgents((r.data || []) as AgentInfo[])).catch(() => {});
    userAPI.list({ page: 1, page_size: 100 }).then(r => setUsers((r.data || []) as SysUser[])).catch(() => {});
  }, []);

  interface TreeNode { title: React.ReactNode; key: string; children?: TreeNode[]; icon?: React.ReactNode }
  const toTreeData = (list: SysOrg[]): TreeNode[] =>
    list.map(o => ({ title: <span><BankOutlined style={{ marginRight: 8, color: '#1890ff' }} />{o.name}</span>, key: String(o.id), children: o.children ? toTreeData(o.children) : undefined, icon: <BankOutlined /> }));

  const handleBindAgent = async (postId: number, agentId: string) => {
    try {
      await orgAPI.bindAgent(postId.toString(), agentId);
      message.success('绑定成功');
      orgAPI.listPosts().then(r => setPosts((r.data || []) as SysPost[])).catch(() => {});
    } catch (e) { message.error((e as Error).message); }
  };

  const handleBindPost = async (userId: number, postId: number) => {
    try {
      await userAPI.update(String(userId), { post_id: postId });
      message.success('岗位绑定成功');
      userAPI.list({ page: 1, page_size: 100 }).then(r => setUsers((r.data || []) as SysUser[])).catch(() => {});
    } catch (e) { message.error((e as Error).message); }
  };

  const userColumns = [
    { title: '用户', dataIndex: 'username', key: 'username', render: (u: string, r: SysUser) => <Space><Avatar size="small" style={{ backgroundColor: r.role === 'admin' ? '#ff4d4f' : '#1890ff' }}>{u[0]}</Avatar>{r.real_name || u}</Space> },
    { title: '角色', dataIndex: 'role', key: 'role', render: (r: string) => <Tag color={r === 'admin' ? 'red' : r === 'employee' ? 'blue' : 'default'}>{r === 'admin' ? '👑 管理员' : r === 'employee' ? '👨‍⚕️ 员工' : '👀 访客'}</Tag> },
    { title: '岗位', dataIndex: 'post_id', key: 'post_id', render: (pid: number) => {
      const post = posts.find(p => p.id === pid);
      return post ? <Tag color="green"><IdcardOutlined /> {post.name}</Tag> : <Tag>未分配</Tag>;
    }},
    { title: '绑定岗位', key: 'action', width: 200, render: (_: unknown, r: SysUser) => (
      <Select 
        placeholder="分配岗位" 
        style={{ width: 180 }} 
        value={r.post_id || undefined}
        onChange={(v: number) => handleBindPost(r.id, v)}
        options={posts.map(p => ({ value: p.id, label: p.name }))} 
      />
    )},
  ];

  const postColumns = [
    { title: '岗位', dataIndex: 'name', key: 'name', render: (n: string) => <Space><IdcardOutlined style={{ color: '#52c41a' }} />{n}</Space> },
    { title: '编码', dataIndex: 'code', key: 'code' },
    { title: '级别', dataIndex: 'level', key: 'level', render: (l: string) => <Tag color={l === 'senior' ? 'red' : l === 'middle' ? 'orange' : 'default'}>{l === 'senior' ? '高级' : l === 'middle' ? '中级' : '初级'}</Tag> },
    { title: '绑定Agent', dataIndex: 'agent_id', key: 'agent_id', render: (id: string) => id ? <Tag color="blue">🤖 {id}</Tag> : <Tag>未绑定</Tag> },
    { title: '操作', key: 'action', width: 200, render: (_: unknown, r: SysPost) => (
      <Select placeholder="绑定Agent" style={{ width: 180 }} value={r.agent_id || undefined}
        onChange={(v: string) => handleBindAgent(r.id, v)}
        options={agents.map(a => ({ value: a.agent_id, label: a.name }))} />
    )},
  ];

  const tabItems = [
    { key: 'posts', label: <><IdcardOutlined /> 岗位管理</>, children: <Table dataSource={selectedOrg ? posts.filter(p => p.org_id === selectedOrg) : posts} columns={postColumns} rowKey="id" size="small" /> },
    { key: 'users', label: <><UserOutlined /> 员工管理</>, children: <Table dataSource={users} columns={userColumns} rowKey="id" size="small" pagination={false} /> },
  ];

  return (
    <div className="fade-in">
      <Row gutter={[16, 16]}>
        <Col span={8}>
          <Card 
            title={<><BankOutlined /> 组织架构</>} 
            extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setOrgModalOpen(true)}>新建部门</Button>}
            style={{ borderRadius: 12 }}
          >
            <Tree treeData={toTreeData(orgs)} onSelect={(keys) => setSelectedOrg(Number(keys[0]))} defaultExpandAll showIcon />
          </Card>
        </Col>
        <Col span={16}>
          <Card title={<><TeamOutlined /> 岗位与员工管理</>} extra={<Button icon={<PlusOutlined />} onClick={() => setPostModalOpen(true)}>新建岗位</Button>} style={{ borderRadius: 12 }}>
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={8}><Statistic title="部门" value={orgs.length} prefix={<BankOutlined />} /></Col>
              <Col span={8}><Statistic title="岗位" value={posts.length} prefix={<IdcardOutlined />} /></Col>
              <Col span={8}><Statistic title="员工" value={users.length} prefix={<UserOutlined />} /></Col>
            </Row>
            <Tabs items={tabItems} defaultActiveKey="posts" />
          </Card>
        </Col>
      </Row>
      <Modal title={<><BankOutlined /> 新建部门</>} open={orgModalOpen} onOk={() => { orgForm.validateFields().then(v => { orgAPI.createOrg(v).then(() => { message.success('创建成功'); setOrgModalOpen(false); orgForm.resetFields(); orgAPI.listOrgs().then(r => setOrgs((r.data || []) as SysOrg[])); }); }); }} onCancel={() => setOrgModalOpen(false)}>
        <Form form={orgForm} layout="vertical">
          <Form.Item name="name" label="部门名称" rules={[{ required: true }]}><Input placeholder="例如：内科" /></Form.Item>
          <Form.Item name="code" label="编码" rules={[{ required: true }]}><Input placeholder="例如：DEPT001" /></Form.Item>
          <Form.Item name="parent_id" label="上级部门"><Select options={orgs.map(o => ({ value: o.id, label: o.name }))} allowClear placeholder="可选" /></Form.Item>
        </Form>
      </Modal>
      <Modal title={<><IdcardOutlined /> 新建岗位</>} open={postModalOpen} onOk={() => { postForm.validateFields().then(v => { orgAPI.createPost(v).then(() => { message.success('创建成功'); setPostModalOpen(false); postForm.resetFields(); orgAPI.listPosts().then(r => setPosts((r.data || []) as SysPost[])); }); }); }} onCancel={() => setPostModalOpen(false)}>
        <Form form={postForm} layout="vertical">
          <Form.Item name="name" label="岗位名称" rules={[{ required: true }]}><Input placeholder="例如：内科医生" /></Form.Item>
          <Form.Item name="code" label="编码" rules={[{ required: true }]}><Input placeholder="例如：POST001" /></Form.Item>
          <Form.Item name="org_id" label="所属部门" rules={[{ required: true }]}><Select options={orgs.map(o => ({ value: o.id, label: o.name }))} placeholder="选择部门" /></Form.Item>
          <Form.Item name="level" label="级别"><Select options={[{ value: 'senior', label: '🏆 高级' }, { value: 'middle', label: '⭐ 中级' }, { value: 'junior', label: '🌱 初级' }]} placeholder="选择级别" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
