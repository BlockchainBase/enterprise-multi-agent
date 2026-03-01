import { useEffect, useState, useRef } from 'react';
import { Card, Input, Button, Typography, Tag, Avatar, Tooltip, Spin, Badge } from 'antd';
import { SendOutlined, UserOutlined, ClearOutlined, RobotOutlined } from '@ant-design/icons';
import Markdown from 'react-markdown';
import { agentAPI, collabAPI, userAgentAPI } from '@/api/client';
import { useAuthStore } from '@/stores/authStore';
import type { AgentInfo, ChatMessage } from '@/types';

const { Text } = Typography;

const AGENT_COLORS: Record<string, string> = {
  coordinator_001: '#722ed1',
  arch_001: '#1890ff',
  backend_001: '#52c41a',
  frontend_001: '#fa8c16',
  market_001: '#eb2f96',
  pm_001: '#13c2c2',
};

const AGENT_EMOJI: Record<string, string> = {
  coordinator_001: '\uD83C\uDFAF',
  arch_001: '\uD83C\uDFD7\uFE0F',
  backend_001: '\uD83D\uDCBB',
  frontend_001: '\uD83C\uDFA8',
  market_001: '\uD83D\uDCC8',
  pm_001: '\uD83D\uDCCB',
};

// 员工快捷指令
const QUICK_COMMANDS = [
  { label: '\uD83D\uDC4B \u4ECB\u7ECD\u81EA\u5DF1', message: '\u8BF7\u4ECB\u7ECD\u4E00\u4E0B\u4F60\u81EA\u5DF1\uFF0C\u4F60\u7684\u804C\u8D23\u548C\u80FD\u529B' },
  { label: '\uD83D\uDCDD \u5206\u6790\u9700\u6C42', message: '\u8BF7\u5E2E\u6211\u5206\u6790\u4EE5\u4E0B\u9700\u6C42\u7684\u53EF\u884C\u6027\u548C\u5B9E\u65BD\u65B9\u6848' },
  { label: '\u2699\uFE0F \u6280\u672F\u65B9\u6848', message: '\u8BF7\u7ED9\u6211\u4E00\u4E2A\u6280\u672F\u5B9E\u73B0\u65B9\u6848\u7684\u5EFA\u8BAE' },
  { label: '\uD83D\uDCCA \u72B6\u6001\u62A5\u544A', message: '\u8BF7\u6C47\u62A5\u5F53\u524D\u9879\u76EE\u72B6\u6001\u548C\u5173\u952E\u6307\u6807' },
];

export default function WorkStation() {
  const { user, role } = useAuthStore();
  const isEmployee = role === 'employee';
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [myAgent, setMyAgent] = useState<AgentInfo | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isEmployee) {
      // 员工：获取自己的专属Agent
      userAgentAPI.getMyAgent().then(res => {
        const ua = (res as any)?.data;
        if (ua?.template) {
          const templateAgent = ua.template;
          setMyAgent(templateAgent);
          setSelectedAgent(templateAgent.agent_id);
        }
        setLoading(false);
      }).catch(() => {
        setLoading(false);
      });
    } else {
      // 管理员：显示所有Agent
      agentAPI.list().then(res => {
        const list = (res.data || []) as AgentInfo[];
        setAgents(list);
        if (list.length > 0) setSelectedAgent(list[0].agent_id);
        setLoading(false);
      }).catch(() => {
        setLoading(false);
      });
    }
  }, [isEmployee]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleSend = async (msg?: string) => {
    const text = msg || input.trim();
    if (!text || !selectedAgent) return;
    const userMsg: ChatMessage = { role: 'user', content: text, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setSending(true);
    try {
      const res = await collabAPI.chatWithAgent(selectedAgent, text);
      const agentMsg: ChatMessage = {
        role: 'agent', content: res.reply, timestamp: new Date().toISOString(),
        agent_id: selectedAgent,
      };
      setMessages(prev => [...prev, agentMsg]);
    } catch {
      setMessages(prev => [...prev, {
        role: 'agent', content: '\u26A0\uFE0F \u62B1\u6B49\uFF0C\u5904\u7406\u8BF7\u6C42\u65F6\u51FA\u9519\u3002\u8BF7\u68C0\u67E5\u5927\u6A21\u578B\u914D\u7F6E\u662F\u5426\u6B63\u786E\u3002',
        timestamp: new Date().toISOString(),
      }]);
    } finally { setSending(false); }
  };

  const handleClear = () => setMessages([]);
  const currentAgent = agents.find(a => a.agent_id === selectedAgent) || myAgent;
  const agentColor = AGENT_COLORS[selectedAgent] || '#1890ff';
  const agentEmoji = AGENT_EMOJI[selectedAgent] || '\uD83E\uDD16';

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}><Spin size="large" /></div>;
  }

  // 员工极简模式：只显示自己的 Agent
  if (isEmployee) {
    if (!myAgent) {
      return (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
          <Card style={{ textAlign: 'center', maxWidth: 400 }}>
            <RobotOutlined style={{ fontSize: 48, color: '#ccc', marginBottom: 16 }} />
            <Typography.Title level={4}>暂无专属AI助手</Typography.Title>
            <Text type="secondary">请联系管理员为您分配岗位，系统将自动为您创建专属的AI助手</Text>
          </Card>
        </div>
      );
    }
  
    return (
      <div className="fade-in" style={{ height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column' }}>
        <Card style={{ flex: 1, display: 'flex', flexDirection: 'column' }} 
          bodyStyle={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 0 }}
          styles={{ header: { borderBottom: '1px solid #f0f0f0', padding: '12px 20px' } }}>
          {/* Header - 简洁显示 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Badge status={currentAgent?.status === 'active' ? 'success' : 'default'} />
              <Avatar style={{ background: agentColor }}>{agentEmoji}</Avatar>
              <div>
                <Text strong>{currentAgent?.name || 'AI 助手'}</Text>
                <div><Text type="secondary" style={{ fontSize: 12 }}>{currentAgent?.description}</Text></div>
              </div>
            </div>
            <Tooltip title="清空对话">
              <Button icon={<ClearOutlined />} size="small" onClick={handleClear} />
            </Tooltip>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflow: 'auto', padding: '16px 20px', background: '#fafafa' }}>
            {messages.length === 0 && (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: '#bbb' }}>
                <div style={{ fontSize: 56, marginBottom: 16 }}>{agentEmoji}</div>
                <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>你好，我是 {currentAgent?.name}</div>
                <div style={{ fontSize: 14, marginBottom: 24 }}>{currentAgent?.description}</div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                  {QUICK_COMMANDS.slice(0, 2).map(cmd => (
                    <Button key={cmd.label} size="small" onClick={() => handleSend(cmd.message)} style={{ borderRadius: 16 }}>{cmd.label}</Button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`chat-message ${msg.role}`}>
                {msg.role === 'agent' && <Avatar size={36} style={{ background: agentColor }}>{agentEmoji}</Avatar>}
                <div className="bubble">
                  {msg.role === 'agent' ? <Markdown>{msg.content}</Markdown> : msg.content}
                  <div style={{ fontSize: 11, color: msg.role === 'user' ? 'rgba(255,255,255,0.7)' : '#bbb', marginTop: 6 }}>
                    {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                {msg.role === 'user' && <Avatar size={36} style={{ background: '#1890ff' }} icon={<UserOutlined />} />}
              </div>
            ))}
            {sending && (
              <div className="chat-message agent">
                <Avatar size={36} style={{ background: agentColor }}>{agentEmoji}</Avatar>
                <div className="bubble" style={{ padding: '16px 20px' }}><div className="typing-indicator"><span /><span /><span /></div></div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div style={{ padding: '12px 20px', borderTop: '1px solid #f0f0f0', background: '#fff', display: 'flex', gap: 12 }}>
            <Input.TextArea value={input} onChange={e => setInput(e.target.value)}
              onPressEnter={e => { if (!e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder={`和 ${currentAgent?.name} 对话...`} disabled={sending} autoSize={{ minRows: 1, maxRows: 4 }} style={{ borderRadius: 12 }} />
            <Button type="primary" icon={<SendOutlined />} onClick={() => handleSend()} loading={sending} style={{ borderRadius: 12 }}>发送</Button>
          </div>
        </Card>
      </div>
    );
  }

  // 管理员模式：显示所有 Agent 列表
  return (
    <div className="fade-in" style={{ display: 'flex', height: 'calc(100vh - 120px)', gap: 16 }}>
      {/* Sidebar */}
      <Card size="small" style={{ width: 220, flexShrink: 0, overflow: 'auto' }}
        title={<Text strong>\uD83E\uDD16 Agent\u56E2\u961F</Text>}>
        {agents.map(a => (
          <div key={a.agent_id} onClick={() => { setSelectedAgent(a.agent_id); setMessages([]); }}
            style={{
              padding: '10px 12px', marginBottom: 8, borderRadius: 10, cursor: 'pointer',
              background: a.agent_id === selectedAgent ? `${AGENT_COLORS[a.agent_id] || '#1890ff'}10` : '#fafafa',
              border: a.agent_id === selectedAgent ? `2px solid ${AGENT_COLORS[a.agent_id] || '#1890ff'}` : '2px solid transparent',
              transition: 'all 0.2s',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20 }}>{AGENT_EMOJI[a.agent_id] || '\uD83E\uDD16'}</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{a.name}</div>
                <div style={{ fontSize: 11, color: '#999' }}>{a.description}</div>
              </div>
            </div>
            <Tag color={a.status === 'active' ? 'green' : 'default'} style={{ marginTop: 4, fontSize: 11 }}>
              {a.status}
            </Tag>
          </div>
        ))}
      </Card>

      {/* Main Chat Area */}
      <Card style={{ flex: 1, display: 'flex', flexDirection: 'column' }} bodyStyle={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 0 }}>
        {/* Header */}
        <div style={{ padding: '12px 20px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar style={{ background: agentColor, fontSize: 20 }}>{agentEmoji}</Avatar>
            <div>
              <Text strong style={{ fontSize: 16 }}>{currentAgent?.name || 'AI\u52A9\u624B'}</Text>
              <div><Text type="secondary" style={{ fontSize: 12 }}>{currentAgent?.description}</Text></div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Tooltip title="\u6E05\u7A7A\u5BF9\u8BDD">
              <Button icon={<ClearOutlined />} size="small" onClick={handleClear} />
            </Tooltip>
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflow: 'auto', padding: '16px 20px', background: '#fafafa' }}>
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#bbb' }}>
              <div style={{ fontSize: 56, marginBottom: 16 }}>{agentEmoji}</div>
              <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>\u4F60\u597D\uFF0C\u6211\u662F{currentAgent?.name || 'AI\u52A9\u624B'}</div>
              <div style={{ fontSize: 14, marginBottom: 24 }}>{currentAgent?.description || '\u8BF7\u9009\u62E9\u4E00\u4E2AAgent\u5F00\u59CB\u5BF9\u8BDD'}</div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                {QUICK_COMMANDS.map(cmd => (
                  <Button key={cmd.label} size="small" onClick={() => handleSend(cmd.message)}
                    style={{ borderRadius: 16 }}>{cmd.label}</Button>
                ))}
              </div>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`chat-message ${msg.role}`}>
              {msg.role === 'agent' && (
                <Avatar size={36} style={{ background: agentColor, flexShrink: 0, fontSize: 16 }}>{agentEmoji}</Avatar>
              )}
              <div className="bubble">
                {msg.role === 'agent' ? (
                  <div className="markdown-body">
                    <Markdown>{msg.content}</Markdown>
                  </div>
                ) : msg.content}
                <div style={{ fontSize: 11, color: msg.role === 'user' ? 'rgba(255,255,255,0.7)' : '#bbb', marginTop: 6, textAlign: 'right' }}>
                  {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              {msg.role === 'user' && (
                <Avatar size={36} style={{ background: '#1890ff', flexShrink: 0 }} icon={<UserOutlined />} />
              )}
            </div>
          ))}
          {sending && (
            <div className="chat-message agent">
              <Avatar size={36} style={{ background: agentColor, flexShrink: 0, fontSize: 16 }}>{agentEmoji}</Avatar>
              <div className="bubble" style={{ padding: '16px 20px' }}>
                <div className="typing-indicator">
                  <span /><span /><span />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div style={{ padding: '12px 20px', borderTop: '1px solid #f0f0f0', background: '#fff', display: 'flex', gap: 12, alignItems: 'flex-end' }}>
          <Input.TextArea value={input} onChange={e => setInput(e.target.value)}
            onPressEnter={e => { if (!e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder={`\u7ED9 ${currentAgent?.name || 'Agent'} \u53D1\u6D88\u606F... (Shift+Enter \u6362\u884C)`}
            disabled={sending} autoSize={{ minRows: 1, maxRows: 4 }}
            style={{ borderRadius: 12 }} />
          <Button type="primary" icon={<SendOutlined />} onClick={() => handleSend()}
            loading={sending} style={{ borderRadius: 12, height: 40 }}
            disabled={!input.trim() || sending}>\u53D1\u9001</Button>
        </div>
      </Card>
    </div>
  );
}
