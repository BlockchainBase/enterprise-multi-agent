import { useEffect, useState, useRef } from 'react';
import { Card, Row, Col, Button, Input, List, Avatar, Tag, Space, message, Empty, Badge } from 'antd';
import { 
  MedicineBoxOutlined, CommentOutlined, CalendarOutlined, 
  FileTextOutlined, HeartOutlined, ClockCircleOutlined,
  SendOutlined, UserOutlined, LeftOutlined, DeleteOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { client } from '@/api/client';

const { TextArea } = Input;

interface ServiceType {
  key: string;
  name: string;
  icon: React.ReactNode;
  color: string;
  desc: string;
}

const serviceTypes: ServiceType[] = [
  { key: 'triage', name: '🩺 智能导诊', icon: <MedicineBoxOutlined />, color: '#1890ff', desc: '症状分析、科室推荐、挂号引导' },
  { key: 'pre_diagnosis', name: '📋 预问诊', icon: <FileTextOutlined />, color: '#52c41a', desc: '症状收集、病史采集、预问诊报告' },
  { key: 'escort', name: '🚶 陪诊服务', icon: <CommentOutlined />, color: '#fa8c16', desc: '就诊流程指引、缴费取药提醒' },
  { key: 'consult', name: '💊 健康咨询', icon: <HeartOutlined />, color: '#eb2f96', desc: '用药指导、报告解读、健康宣教' },
  { key: 'followup', name: '📞 随访管理', icon: <ClockCircleOutlined />, color: '#722ed1', desc: '用药提醒、复诊提醒、康复指导' },
];

interface ChatMessage {
  id: number;
  role: string;
  content: string;
  created_at: string;
}

export default function PatientWorkStation() {
  const [patient, setPatient] = useState<any>(null);
  const [token, setToken] = useState<string>('');
  const [services, setServices] = useState<any[]>([]);
  const [activeService, setActiveService] = useState<any>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const storedToken = localStorage.getItem('patient_token');
    const storedPatient = localStorage.getItem('patient_info');
    
    if (!storedToken || !storedPatient) {
      message.error('请先登录');
      navigate('/patient-login');
      return;
    }
    
    setToken(storedToken);
    setPatient(JSON.parse(storedPatient));
    loadServices(storedToken);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadServices = async (authToken: string) => {
    try {
      const res = await client.get('/patient/agents', { token: authToken });
      setServices(res.data || []);
    } catch (e) {
      console.error('加载服务失败', e);
    }
  };

  const startService = async (serviceType: string) => {
    try {
      const res = await client.post(`/patient/agents/${serviceType}`, {}, { token });
      const newService = res;
      setServices(prev => [newService, ...prev]);
      setActiveService(newService);
      setMessages([{
        id: Date.now(),
        role: 'assistant',
        content: newService.welcome,
        created_at: new Date().toISOString()
      }]);
    } catch (e: any) {
      message.error(e.message || '启动服务失败');
    }
  };

  const selectService = async (service: any) => {
    setActiveService(service);
    try {
      const res = await client.get(`/patient/chat/${service.conversation_id}`, { token });
      setMessages(res.data || []);
    } catch (e) {
      setMessages([]);
    }
  };

  const sendMessage = async () => {
    if (!inputValue.trim() || !activeService || sending) return;
    
    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: inputValue,
      created_at: new Date().toISOString()
    };
    setMessages([...messages, userMsg]);
    setInputValue('');
    setSending(true);

    try {
      const res = await client.post(`/patient/chat/${activeService.conversation_id}`, 
        { message: inputValue },
        { token }
      );
      const assistantMsg: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: res.message,
        created_at: new Date().toISOString()
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (e: any) {
      message.error(e.message || '发送失败');
    } finally {
      setSending(false);
    }
  };

  const clearChat = async () => {
    if (!activeService) return;
    try {
      await client.post(`/patient/chat/${activeService.conversation_id}/clear`, {}, { token });
      setMessages([]);
      message.success('会话已清除');
    } catch (e: any) {
      message.error(e.message || '清除失败');
    }
  };

  const logout = () => {
    localStorage.removeItem('patient_token');
    localStorage.removeItem('patient_info');
    navigate('/patient-login');
  };

  const getServiceTypeInfo = (type: string) => serviceTypes.find(s => s.key === type) || serviceTypes[0];

  if (!patient) return null;

  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      {/* 顶部Header */}
      <div style={{ 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', 
        padding: '16px 24px',
        color: 'white',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
      }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 'bold' }}>🏥 医院多智能体元宇宙 - 患者端</div>
          <div style={{ fontSize: 14, opacity: 0.9 }}>欢迎 {patient.name || patient.phone}</div>
        </div>
        <Button type="primary" danger onClick={logout} icon={<LeftOutlined />}>
          退出登录
        </Button>
      </div>

      <div style={{ padding: 16, maxWidth: 1400, margin: '0 auto' }}>
        <Row gutter={16}>
          {/* 左侧：服务选择 */}
          <Col xs={24} md={6}>
            <Card 
              title={<><MedicineBoxOutlined /> 我的专属Agent</>}
              style={{ marginBottom: 16, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}
              headStyle={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}
              bodyStyle={{ padding: '12px', background: 'white' }}
            >
              <div style={{ textAlign: 'center', padding: '8px 0', color: '#333' }}>
                <Avatar size={64} style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                  <MedicineBoxOutlined style={{ fontSize: 32 }} />
                </Avatar>
                <div style={{ fontSize: 16, fontWeight: 'bold', marginTop: 8 }}>智慧患者服务助手</div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>1个Agent · 5种技能服务</div>
              </div>
              <div style={{ marginTop: 16, marginBottom: 8, fontSize: 13, color: '#333', fontWeight: 500 }}>选择技能服务：</div>
              <List
                dataSource={serviceTypes}
                renderItem={(item) => (
                  <List.Item
                    style={{ 
                      padding: '12px',
                      cursor: 'pointer',
                      borderRadius: 8,
                      marginBottom: 8,
                      background: activeService?.service_type === item.key ? '#e6f7ff' : 'transparent',
                      border: activeService?.service_type === item.key ? '1px solid #1890ff' : '1px solid #f0f0f0'
                    }}
                    onClick={() => startService(item.key)}
                  >
                    <List.Item.Meta
                      avatar={<Avatar style={{ backgroundColor: item.color }}>{item.icon}</Avatar>}
                      title={item.name}
                      description={<span style={{ fontSize: 12, color: '#888' }}>{item.desc}</span>}
                    />
                  </List.Item>
                )}
              />
            </Card>

            {/* 我的会话 */}
            <Card 
              title={<><CommentOutlined /> 我的会话</>}
              bodyStyle={{ padding: '8px', maxHeight: 300, overflow: 'auto' }}
            >
              {services.length === 0 ? (
                <Empty description="暂无会话" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                <List
                  dataSource={services}
                  renderItem={(item) => {
                    const info = getServiceTypeInfo(item.service_type);
                    return (
                      <List.Item
                        style={{ 
                          padding: '8px 12px',
                          cursor: 'pointer',
                          background: activeService?.conversation_id === item.conversation_id ? '#e6f7ff' : 'transparent',
                          borderRadius: 6
                        }}
                        onClick={() => selectService(item)}
                      >
                        <List.Item.Meta
                          avatar={<Avatar size="small" style={{ backgroundColor: info.color }}>{info.icon}</Avatar>}
                          title={<span style={{ fontSize: 13 }}>{info.name}</span>}
                          description={<span style={{ fontSize: 11, color: '#888' }}>{new Date(item.created_at).toLocaleString()}</span>}
                        />
                      </List.Item>
                    );
                  }}
                />
              )}
            </Card>
          </Col>

          {/* 右侧：对话区域 */}
          <Col xs={24} md={18}>
            <Card 
              style={{ height: 'calc(100vh - 140px)', display: 'flex', flexDirection: 'column' }}
              bodyStyle={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}
            >
              {/* 对话Header */}
              <div style={{ 
                padding: '16px 20px', 
                borderBottom: '1px solid #f0f0f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {activeService ? (
                    <>
                      <Avatar style={{ backgroundColor: getServiceTypeInfo(activeService.service_type).color }}>
                        {getServiceTypeInfo(activeService.service_type).icon}
                      </Avatar>
                      <div>
                        <div style={{ fontWeight: 'bold' }}>{getServiceTypeInfo(activeService.service_type).name}</div>
                        <div style={{ fontSize: 12, color: '#888' }}>AI助手为您服务</div>
                      </div>
                    </>
                  ) : (
                    <div style={{ color: '#888' }}>请选择或启动一个服务</div>
                  )}
                </div>
                {activeService && (
                  <Button icon={<DeleteOutlined />} onClick={clearChat}>
                    清除会话
                  </Button>
                )}
              </div>

              {/* 消息区域 */}
              <div style={{ 
                flex: 1, 
                overflow: 'auto', 
                padding: 20,
                background: '#fafafa'
              }}>
                {!activeService ? (
                  <div style={{ textAlign: 'center', marginTop: 100, color: '#888' }}>
                    <MedicineBoxOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                    <div>请从左侧选择一项服务开始使用</div>
                  </div>
                ) : (
                  <>
                    {messages.map((msg) => (
                      <div 
                        key={msg.id} 
                        style={{ 
                          display: 'flex', 
                          marginBottom: 16,
                          justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start'
                        }}
                      >
                        {msg.role === 'assistant' && (
                          <Avatar style={{ backgroundColor: getServiceTypeInfo(activeService.service_type).color, marginRight: 8 }}>
                            {getServiceTypeInfo(activeService.service_type).icon}
                          </Avatar>
                        )}
                        <div style={{ 
                          maxWidth: '70%',
                          padding: '12px 16px',
                          borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                          background: msg.role === 'user' ? '#1890ff' : 'white',
                          color: msg.role === 'user' ? 'white' : '#333',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                          lineHeight: 1.6
                        }}>
                          {msg.content}
                        </div>
                        {msg.role === 'user' && (
                          <Avatar style={{ backgroundColor: '#52c41a', marginLeft: 8 }}>
                            <UserOutlined />
                          </Avatar>
                        )}
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>

              {/* 输入区域 */}
              <div style={{ 
                padding: 16, 
                borderTop: '1px solid #f0f0f0',
                background: 'white'
              }}>
                <div style={{ display: 'flex', gap: 12 }}>
                  <TextArea
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onPressEnter={(e) => {
                      if (!e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder={activeService ? "请输入消息，按Shift+Enter换行..." : "请先选择服务"}
                    disabled={!activeService}
                    autoSize={{ minRows: 1, maxRows: 4 }}
                    style={{ flex: 1, borderRadius: 8 }}
                  />
                  <Button 
                    type="primary" 
                    icon={<SendOutlined />}
                    onClick={sendMessage}
                    disabled={!activeService || !inputValue.trim()}
                    loading={sending}
                    style={{ 
                      height: 'auto', 
                      padding: '8px 20px',
                      background: activeService ? getServiceTypeInfo(activeService.service_type).color : '#d9d9d9',
                      border: 'none'
                    }}
                  >
                    发送
                  </Button>
                </div>
              </div>
            </Card>
          </Col>
        </Row>
      </div>
    </div>
  );
}