import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Input, Button, Typography, Tag, Avatar, Tooltip, Spin, Badge, Row, Col, List, Empty, Tabs, Divider, Space } from 'antd';
import { 
  SendOutlined, UserOutlined, ClearOutlined, RobotOutlined, 
  FolderOutlined, ThunderboltOutlined, BookOutlined, MessageOutlined,
  CheckCircleOutlined, ClockCircleOutlined, RightOutlined, StarOutlined,
  CrownOutlined, MedicineBoxOutlined, ExperimentOutlined, ScanOutlined,
  CalculatorOutlined, TeamOutlined
} from '@ant-design/icons';
import Markdown from 'react-markdown';
import { userAgentAPI, skillAPI, knowledgeAPI } from '@/api/client';
import { useAuthStore } from '@/stores/authStore';
import type { AgentInfo, ChatMessage } from '@/types';

const { Text, Title } = Typography;

// Agent类型对应的图标和颜色
const AGENT_CONFIG: Record<string, { icon: any; color: string; bg: string }> = {
  coordinator: { icon: <CrownOutlined />, color: '#722ed1', bg: 'linear-gradient(135deg, #722ed1 0%, #b37feb 100%)' },
  medical: { icon: <MedicineBoxOutlined />, color: '#1890ff', bg: 'linear-gradient(135deg, #1890ff 0%, #69c0ff 100%)' },
  nursing: { icon: <TeamOutlined />, color: '#52c41a', bg: 'linear-gradient(135deg, #52c41a 0%, #95de64 100%)' },
  lab: { icon: <ExperimentOutlined />, color: '#fa8c16', bg: 'linear-gradient(135deg, #fa8c16 0%, #ffd666 100%)' },
  imaging: { icon: <ScanOutlined />, color: '#eb2f96', bg: 'linear-gradient(135deg, #eb2f96 0%, #ff85c0 100%)' },
  pharmacy: { icon: <MedicineBoxOutlined />, color: '#13c2c2', bg: 'linear-gradient(135deg, #13c2c2 0%, #36cfc9 100%)' },
  admin: { icon: <CrownOutlined />, color: '#faad14', bg: 'linear-gradient(135deg, #faad14 0%, #ffe58f 100%)' },
  finance: { icon: <CalculatorOutlined />, color: '#722ed1', bg: 'linear-gradient(135deg, #722ed1 0%, #b37feb 100%)' },
};

export default function EmployeeWorkStation() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [myAgent, setMyAgent] = useState<any>(null);
  const [workspace, setWorkspace] = useState<any>(null);
  const [skills, setSkills] = useState<any[]>([]);
  const [knowledge, setKnowledge] = useState<any[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('chat');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [agentRes, wsRes, skillsRes, knowledgeRes] = await Promise.all([
          userAgentAPI.getMyAgent(),
          userAgentAPI.getMyWorkspace(),
          skillAPI.list(),
          knowledgeAPI.list({ page_size: 10 }),
        ]);
        setMyAgent((agentRes as any)?.data?.template);
        setWorkspace((wsRes as any)?.data);
        setSkills((skillsRes.data || []) as any[]);
        setKnowledge((knowledgeRes.data || []) as any[]);
      } catch {} finally { setLoading(false); }
    };
    fetchData();
  }, []);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleSend = async (msg?: string) => {
    const text = msg || input.trim();
    if (!text || !myAgent?.agent_id) return;
    const userMsg: ChatMessage = { role: 'user', content: text, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setSending(true);
    try {
      const res = await fetch(`/api/v1/collab/chat/${myAgent.agent_id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ message: text }),
      }).then(r => r.json()).catch(() => ({ reply: '抱歉，我现在无法处理您的请求。请稍后再试。' }));
      
      const agentMsg: ChatMessage = {
        role: 'agent', content: res.reply || '你好！我是您的专属AI助手，有什么可以帮您的？', 
        timestamp: new Date().toISOString(), agent_id: myAgent.agent_id,
      };
      setMessages(prev => [...prev, agentMsg]);
    } catch {
      setMessages(prev => [...prev, {
        role: 'agent', content: '抱歉，处理请求时出错。请检查大模型配置是否正确。',
        timestamp: new Date().toISOString(),
      }]);
    } finally { setSending(false); }
  };

  const handleClear = () => setMessages([]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  if (!myAgent) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '70vh' }}>
        <Card style={{ textAlign: 'center', maxWidth: 420, borderRadius: 16, boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}>
          <div style={{ 
            width: 80, height: 80, borderRadius: '50%', background: '#f0f5ff', 
            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px'
          }}>
            <RobotOutlined style={{ fontSize: 36, color: '#1890ff' }} />
          </div>
          <Title level={4} style={{ marginBottom: 8 }}>暂无专属AI助手</Title>
          <Text type="secondary">请联系管理员为您分配岗位，系统将自动为您创建专属的AI助手</Text>
        </Card>
      </div>
    );
  }

  const agentConfig = AGENT_CONFIG[myAgent.agent_type] || AGENT_CONFIG.medical;

  // 快捷指令
  const quickCommands = [
    { label: '👋 介绍自己', cmd: '请介绍一下你自己' },
    { label: '🔬 分析检验', cmd: '请帮我分析检验结果' },
    { label: '💊 处方审核', cmd: '请帮我审核处方' },
    { label: '📋 病历查阅', cmd: '请帮我查阅病历' },
  ];

  // 功能菜单
  const menuItems = [
    { key: 'chat', icon: <MessageOutlined />, label: 'AI对话', desc: '与专属Agent智能对话' },
    { key: 'workspace', icon: <FolderOutlined />, label: '工作空间', desc: '任务/文件/流程管理' },
    { key: 'skills', icon: <ThunderboltOutlined />, label: '我的Skills', desc: '可用技能快速调用' },
    { key: 'knowledge', icon: <BookOutlined />, label: '知识库', desc: '医学知识快速查阅' },
  ];

  return (
    <div className="fade-in" style={{ height: 'calc(100vh - 120px)', padding: '0 4px' }}>
      <Row gutter={20} style={{ height: '100%' }}>
        {/* 左侧个人中心 */}
        <Col span={5} style={{ height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {/* Agent信息卡片 */}
          <Card 
            bodyStyle={{ padding: 20 }}
            style={{ 
              marginBottom: 16, borderRadius: 16, 
              boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
              background: agentConfig.bg,
              color: '#fff',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div style={{ 
                width: 72, height: 72, borderRadius: '50%', 
                background: 'rgba(255,255,255,0.25)', 
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 12px', fontSize: 32, color: '#fff'
              }}>
                {myAgent.name?.[0]}
              </div>
              <Title level={5} style={{ color: '#fff', margin: 0 }}>{myAgent.name}</Title>
              <Tag style={{ marginTop: 8, background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff' }}>
                {myAgent.agent_type === 'professional' ? '🏥 专业助手' : '⚡ 协调助手'}
              </Tag>
            </div>
          </Card>

          {/* 功能导航 */}
          <Card 
            bodyStyle={{ padding: '8px 12px' }}
            style={{ flex: 1, borderRadius: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', overflow: 'auto' }}
          >
            <div style={{ padding: '4px 8px', marginBottom: 8 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>功能导航</Text>
            </div>
            <Space direction="vertical" style={{ width: '100%' }} size={4}>
              {menuItems.map(item => (
                <div 
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  style={{ 
                    padding: '12px 16px', borderRadius: 10, cursor: 'pointer',
                    background: activeTab === item.key ? `${agentConfig.color}10` : 'transparent',
                    border: activeTab === item.key ? `1px solid ${agentConfig.color}30` : '1px solid transparent',
                    transition: 'all 0.2s',
                    display: 'flex', alignItems: 'center', gap: 12,
                  }}
                >
                  <div style={{ 
                    width: 36, height: 36, borderRadius: 10, 
                    background: activeTab === item.key ? agentConfig.color : '#f5f5f5',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: activeTab === item.key ? '#fff' : '#999',
                    fontSize: 16,
                  }}>
                    {item.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 500, fontSize: 14 }}>{item.label}</div>
                    <div style={{ fontSize: 11, color: '#999' }}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </Space>

            <Divider style={{ margin: '12px 0' }} />

            {/* 快捷统计 */}
            <div style={{ padding: '4px 8px' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>我的资源</Text>
            </div>
            <Row gutter={[8, 8]} style={{ padding: '4px 8px' }}>
              <Col span={8}>
                <div style={{ textAlign: 'center', padding: '8px 4px', background: '#f9f9f9', borderRadius: 8 }}>
                  <div style={{ fontSize: 18, fontWeight: 600, color: agentConfig.color }}>{skills.length}</div>
                  <div style={{ fontSize: 10, color: '#999' }}>Skills</div>
                </div>
              </Col>
              <Col span={8}>
                <div style={{ textAlign: 'center', padding: '8px 4px', background: '#f9f9f9', borderRadius: 8 }}>
                  <div style={{ fontSize: 18, fontWeight: 600, color: agentConfig.color }}>{knowledge.length}</div>
                  <div style={{ fontSize: 10, color: '#999' }}>知识</div>
                </div>
              </Col>
              <Col span={8}>
                <div style={{ textAlign: 'center', padding: '8px 4px', background: '#f9f9f9', borderRadius: 8 }}>
                  <div style={{ fontSize: 18, fontWeight: 600, color: agentConfig.color }}>{messages.length}</div>
                  <div style={{ fontSize: 10, color: '#999' }}>对话</div>
                </div>
              </Col>
            </Row>
          </Card>
        </Col>

        {/* 主内容区 */}
        <Col span={19} style={{ height: '100%', overflow: 'hidden' }}>
          {/* AI对话区域 */}
          {activeTab === 'chat' && (
            <Card 
              bodyStyle={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 0, height: '100%' }}
              style={{ height: '100%', borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.04)', overflow: 'hidden' }}
            >
              {/* 对话头部 */}
              <div style={{ 
                padding: '16px 24px', borderBottom: '1px solid #f0f0f0', 
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: '#fff',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Badge status={myAgent.status === 'active' ? 'success' : 'default'} />
                  <Avatar style={{ background: agentConfig.color, fontSize: 18 }}>{myAgent.name?.[0]}</Avatar>
                  <div>
                    <Text strong style={{ fontSize: 15 }}>{myAgent.name}</Text>
                    <div><Text type="secondary" style={{ fontSize: 12 }}>{myAgent.description}</Text></div>
                  </div>
                </div>
                <Button icon={<ClearOutlined />} size="small" onClick={handleClear}>清空对话</Button>
              </div>

              {/* 快捷指令 */}
              {messages.length === 0 && (
                <div style={{ padding: '24px', borderBottom: '1px solid #f5f5f5', background: '#fafafa' }}>
                  <div style={{ textAlign: 'center', marginBottom: 20 }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>🤖</div>
                    <Title level={4} style={{ margin: '0 0 8px' }}>你好，我是 {myAgent.name}</Title>
                    <Text type="secondary">{myAgent.description}</Text>
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                    {quickCommands.map(cmd => (
                      <Button 
                        key={cmd.cmd}
                        onClick={() => handleSend(cmd.cmd)} 
                        style={{ borderRadius: 20, height: 36 }}
                      >
                        {cmd.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {/* 消息列表 */}
              <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px', background: '#fafafa' }}>
                {messages.map((msg, i) => (
                  <div key={i} className={`chat-message ${msg.role}`} style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    {msg.role === 'agent' && (
                      <>
                        <Avatar size={40} style={{ background: agentConfig.color, flexShrink: 0 }}>{myAgent.name?.[0]}</Avatar>
                        <div className="bubble" style={{ 
                          background: '#fff', padding: '14px 18px', borderRadius: '4px 18px 18px 18px', 
                          maxWidth: '70%', boxShadow: '0 1px 4px rgba(0,0,0,0.04)', flex: 1 
                        }}>
                          <Markdown>{msg.content}</Markdown>
                          <div style={{ fontSize: 11, color: '#bbb', marginTop: 8 }}>
                            {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </>
                    )}
                    {msg.role === 'user' && (
                      <>
                        <div style={{ flex: 1 }} />
                        <div className="bubble" style={{ 
                          background: agentConfig.color, color: '#fff', padding: '14px 18px', 
                          borderRadius: '18px 4px 18px 18px', maxWidth: '70%', flex: 1 
                        }}>
                          {msg.content}
                          <div style={{ fontSize: 11, opacity: 0.7, marginTop: 8, textAlign: 'right' }}>
                            {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                        <Avatar size={40} style={{ background: '#1890ff', flexShrink: 0 }} icon={<UserOutlined />} />
                      </>
                    )}
                  </div>
                ))}
                {sending && (
                  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <Avatar size={40} style={{ background: agentConfig.color }}>{myAgent.name?.[0]}</Avatar>
                    <div style={{ background: '#fff', padding: '14px 20px', borderRadius: '4px 18px 18px 18px' }}>
                      <div className="typing-indicator"><span /><span /><span /></div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* 输入框 */}
              <div style={{ 
                padding: '16px 24px', borderTop: '1px solid #f0f0f0', background: '#fff',
                display: 'flex', gap: 12, alignItems: 'flex-end'
              }}>
                <Input.TextArea 
                  value={input} 
                  onChange={e => setInput(e.target.value)}
                  onPressEnter={e => { if (!e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  placeholder={`和 ${myAgent.name} 对话...`} 
                  disabled={sending} 
                  autoSize={{ minRows: 1, maxRows: 4 }} 
                  style={{ 
                    borderRadius: 12, border: `1px solid #e8e8e8`, 
                    boxShadow: '0 1px 4px rgba(0,0,0,0.02)' 
                  }} 
                />
                <Button 
                  type="primary" 
                  icon={<SendOutlined />} 
                  onClick={() => handleSend()} 
                  loading={sending} 
                  style={{ 
                    borderRadius: 12, height: 42, width: 42,
                    background: agentConfig.color, borderColor: agentConfig.color,
                    boxShadow: `0 4px 12px ${agentConfig.color}40`
                  }} 
                />
              </div>
            </Card>
          )}

          {/* 工作空间 */}
          {activeTab === 'workspace' && (
            <Card 
              title={<><FolderOutlined /> 工作空间</>} 
              style={{ height: '100%', borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}
              bodyStyle={{ overflow: 'auto', padding: 16 }}
            >
              <Row gutter={[16, 16]}>
                <Col span={8}>
                  <Card size="small" title="📋 任务数据" extra={<Button type="link" size="small">+新建</Button>} style={{ borderRadius: 12 }}>
                    {workspace?.task_data && Object.keys(workspace.task_data).length > 0 ? (
                      <List size="small" dataSource={Object.entries(workspace.task_data)} renderItem={([k, v]) => (
                        <List.Item><Tag>{k}</Tag><Text ellipsis>{String(v)}</Text></List.Item>
                      )} />
                    ) : <Empty description="暂无任务" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
                  </Card>
                </Col>
                <Col span={8}>
                  <Card size="small" title="📁 文件数据" style={{ borderRadius: 12 }}>
                    {workspace?.file_data && Object.keys(workspace.file_data).length > 0 ? (
                      <List size="small" dataSource={Object.entries(workspace.file_data)} renderItem={([k, v]) => (
                        <List.Item><Tag color="blue">{k}</Tag><Text ellipsis>{String(v)}</Text></List.Item>
                      )} />
                    ) : <Empty description="暂无文件" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
                  </Card>
                </Col>
                <Col span={8}>
                  <Card size="small" title="🔄 流程数据" style={{ borderRadius: 12 }}>
                    {workspace?.process_data && Object.keys(workspace.process_data).length > 0 ? (
                      <List size="small" dataSource={Object.entries(workspace.process_data)} renderItem={([k, v]) => (
                        <List.Item><Tag color="green">{k}</Tag><Text ellipsis>{String(v)}</Text></List.Item>
                      )} />
                    ) : <Empty description="暂无流程" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
                  </Card>
                </Col>
              </Row>
            </Card>
          )}

          {/* Skills */}
          {activeTab === 'skills' && (
            <Card 
              title={<><ThunderboltOutlined /> 我的Skills</>} 
              style={{ height: '100%', borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}
              bodyStyle={{ overflow: 'auto', padding: 16 }}
            >
              {skills.length > 0 ? (
                <Row gutter={[16, 16]}>
                  {skills.map(skill => (
                    <Col xs={24} sm={12} md={8} key={skill.skill_id}>
                      <Card 
                        size="small" 
                        hoverable 
                        style={{ 
                          borderRadius: 12, 
                          borderLeft: `4px solid ${agentConfig.color}`,
                          transition: 'all 0.2s',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div style={{ flex: 1 }}>
                            <Text strong>{skill.name}</Text>
                            <div><Text type="secondary" style={{ fontSize: 12 }}>{skill.description}</Text></div>
                          </div>
                          <Tag color={skill.status === 'active' ? 'green' : 'default'}>{skill.status}</Tag>
                        </div>
                        <div style={{ marginTop: 12 }}>
                          <Button 
                            size="small" 
                            type="primary" 
                            style={{ background: agentConfig.color, borderColor: agentConfig.color }}
                            onClick={() => { setActiveTab('chat'); handleSend(`请使用${skill.name}技能帮我处理`); }}
                          >
                            调用技能
                          </Button>
                        </div>
                      </Card>
                    </Col>
                  ))}
                </Row>
              ) : <Empty description="暂无可用Skills" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
            </Card>
          )}

          {/* 知识库 */}
          {activeTab === 'knowledge' && (
            <Card 
              title={<><BookOutlined /> 知识库</>} 
              style={{ height: '100%', borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}
              bodyStyle={{ overflow: 'auto', padding: 16 }}
            >
              {knowledge.length > 0 ? (
                <List
                  dataSource={knowledge}
                  renderItem={item => (
                    <List.Item style={{ padding: '12px 16px', borderRadius: 10, marginBottom: 8, background: '#fafafa' }}>
                      <List.Item.Meta
                        title={<Text strong>{item.title}</Text>}
                        description={<Text type="secondary" ellipsis>{item.content?.substring(0, 80)}...</Text>}
                      />
                      <Button 
                        size="small" 
                        type="primary"
                        style={{ background: agentConfig.color, borderColor: agentConfig.color }}
                        onClick={() => { setActiveTab('chat'); handleSend(`请帮我查找关于「${item.title}」的知识`); }}
                      >
                        查阅
                      </Button>
                    </List.Item>
                  )}
                />
              ) : <Empty description="暂无可用知识库" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
            </Card>
          )}
        </Col>
      </Row>
    </div>
  );
}
