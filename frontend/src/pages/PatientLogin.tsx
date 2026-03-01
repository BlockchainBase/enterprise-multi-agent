import { useState } from 'react';
import { Card, Form, Input, Button, message, Radio, Tabs, Divider } from 'antd';
import { MobileOutlined, MessageOutlined, LockOutlined, UserOutlined, LoginOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { client } from '@/api/client';

interface LoginProps {
  onLogin?: (token: string, user: any) => void;
}

export default function PatientLogin({ onLogin }: LoginProps) {
  const [loading, setLoading] = useState(false);
  const [codeLoading, setCodeLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [loginPhone, setLoginPhone] = useState('');
  const [registerPhone, setRegisterPhone] = useState('');
  const navigate = useNavigate();

  const sendCode = async (phone: string) => {
    if (!phone || phone.length !== 11) {
      message.error('请输入正确的手机号');
      return;
    }
    setCodeLoading(true);
    try {
      const res = await client.post('/patient/send-code', { phone, purpose: 'login' });
      message.success(`验证码已发送: ${res.code}`); // Mock模式显示验证码
      setCountdown(60);
      const timer = setInterval(() => {
        setCountdown((c) => {
          if (c <= 1) {
            clearInterval(timer);
            return 0;
          }
          return c - 1;
        });
      }, 1000);
    } catch (e: any) {
      message.error(e.message || '发送失败');
    } finally {
      setCodeLoading(false);
    }
  };

  const handleLogin = async (values: { phone: string; code: string }) => {
    setLoading(true);
    try {
      const res = await client.post('/patient/login', values);
      localStorage.setItem('patient_token', res.token);
      localStorage.setItem('patient_info', JSON.stringify(res.patient));
      message.success('登录成功');
      onLogin?.(res.token, res.patient);
      navigate('/patient-workstation');
    } catch (e: any) {
      message.error(e.message || '登录失败');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (values: { phone: string; code: string; name: string; password: string }) => {
    setLoading(true);
    try {
      const res = await client.post('/patient/register', values);
      localStorage.setItem('patient_token', res.token);
      localStorage.setItem('patient_info', JSON.stringify(res.patient));
      message.success('注册成功');
      onLogin?.(res.token, res.patient);
      navigate('/patient-workstation');
    } catch (e: any) {
      message.error(e.message || '注册失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px'
    }}>
      <Card 
        style={{ 
          width: 400, 
          borderRadius: 16, 
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          overflow: 'hidden'
        }}
        bodyStyle={{ padding: '32px' }}
      >
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ 
            fontSize: 28, 
            fontWeight: 'bold', 
            color: '#667eea',
            marginBottom: 8 
          }}>
            🏥 医院多智能体元宇宙
          </div>
          <div style={{ color: '#666', fontSize: 14 }}>
            患者服务入口
          </div>
        </div>

        <Tabs 
          centered 
          items={[
            {
              key: 'login',
              label: '验证码登录',
              children: (
                <Form layout="vertical" onFinish={handleLogin}>
                  <Form.Item name="phone" rules={[{ required: true, message: '请输入手机号' }]}>
                    <Input 
                      prefix={<MobileOutlined />} 
                      placeholder="请输入手机号" 
                      size="large"
                      maxLength={11}
                      onChange={(e) => setLoginPhone(e.target.value)}
                    />
                  </Form.Item>
                  <Form.Item name="code" rules={[{ required: true, message: '请输入验证码' }]}>
                    <div style={{ display: 'flex', gap: 12 }}>
                      <Input 
                        prefix={<MessageOutlined />} 
                        placeholder="请输入验证码" 
                        size="large"
                        maxLength={6}
                        style={{ flex: 1 }}
                      />
                      <Button 
                        size="large"
                        onClick={() => sendCode(loginPhone)}
                        disabled={countdown > 0 || loginPhone.length !== 11}
                        loading={codeLoading}
                        style={{ minWidth: 100 }}
                      >
                        {countdown > 0 ? `${countdown}s` : '获取验证码'}
                      </Button>
                    </div>
                  </Form.Item>
                  <Form.Item>
                    <Button 
                      type="primary" 
                      htmlType="submit" 
                      size="large" 
                      block
                      loading={loading}
                      style={{ 
                        height: 48, 
                        fontSize: 16,
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        border: 'none'
                      }}
                    >
                      <LoginOutlined /> 登录
                    </Button>
                  </Form.Item>
                </Form>
              )
            },
            {
              key: 'register',
              label: '注册新账号',
              children: (
                <Form layout="vertical" onFinish={handleRegister}>
                  <Form.Item name="phone" rules={[{ required: true, message: '请输入手机号' }]}>
                    <Input 
                      prefix={<MobileOutlined />} 
                      placeholder="请输入手机号" 
                      size="large"
                      maxLength={11}
                      onChange={(e) => setRegisterPhone(e.target.value)}
                    />
                  </Form.Item>
                  <Form.Item name="code" rules={[{ required: true, message: '请输入验证码' }]}>
                    <div style={{ display: 'flex', gap: 12 }}>
                      <Input 
                        prefix={<MessageOutlined />} 
                        placeholder="请输入验证码" 
                        size="large"
                        maxLength={6}
                        style={{ flex: 1 }}
                      />
                      <Button 
                        size="large"
                        onClick={() => sendCode(registerPhone)}
                        disabled={countdown > 0 || registerPhone.length !== 11}
                        loading={codeLoading}
                        style={{ minWidth: 100 }}
                      >
                        {countdown > 0 ? `${countdown}s` : '获取验证码'}
                      </Button>
                    </div>
                  </Form.Item>
                  <Form.Item name="name" rules={[{ required: true, message: '请输入姓名' }]}>
                    <Input 
                      prefix={<UserOutlined />} 
                      placeholder="请输入姓名" 
                      size="large"
                    />
                  </Form.Item>
                  <Form.Item name="password" rules={[{ required: true, message: '请设置密码' }]}>
                    <Input.Password 
                      prefix={<LockOutlined />} 
                      placeholder="请设置密码" 
                      size="large"
                    />
                  </Form.Item>
                  <Form.Item>
                    <Button 
                      type="primary" 
                      htmlType="submit" 
                      size="large" 
                      block
                      loading={loading}
                      style={{ 
                        height: 48, 
                        fontSize: 16,
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        border: 'none'
                      }}
                    >
                      <LoginOutlined /> 注册并登录
                    </Button>
                  </Form.Item>
                </Form>
              )
            }
          ]}
        />

        <Divider plain style={{ color: '#999' }}>
          温馨提示
        </Divider>
        <div style={{ fontSize: 12, color: '#888', lineHeight: 1.8 }}>
          <div>• 首次登录自动注册账号</div>
          <div>• 验证码5分钟内有效</div>
          <div>• 本系统为演示环境，验证码直接显示</div>
        </div>
      </Card>
    </div>
  );
}