import { useEffect, useState } from 'react';
import { Card, Tabs, Form, Input, Switch, Button, message, Descriptions, Tag, Select, Slider, InputNumber, Space, Alert, Typography, Divider, Spin } from 'antd';
import { SettingOutlined, ApiOutlined, CheckCircleOutlined, ExclamationCircleOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { settingsAPI } from '@/api/client';

const { Text, Paragraph } = Typography;

interface LLMConfig {
  api_key: string;
  base_url: string;
  model: string;
  temperature: number;
  max_tokens: number;
  configured: boolean;
}

const PROVIDERS = [
  { label: 'OpenAI', value: 'openai', url: 'https://api.openai.com/v1', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'] },
  { label: 'DeepSeek', value: 'deepseek', url: 'https://api.deepseek.com', models: ['deepseek-chat', 'deepseek-coder', 'deepseek-reasoner'] },
  { label: 'Moonshot (月之暗面)', value: 'moonshot', url: 'https://api.moonshot.cn/v1', models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'] },
  { label: '通义千问', value: 'qwen', url: 'https://dashscope.aliyuncs.com/compatible-mode/v1', models: ['qwen-turbo', 'qwen-plus', 'qwen-max', 'qwen-long'] },
  { label: 'Ollama (本地)', value: 'ollama', url: 'http://localhost:11434/v1', models: ['llama3', 'qwen2', 'mistral', 'codellama'] },
  { label: '自定义', value: 'custom', url: '', models: [] },
];

function LLMSettings() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [config, setConfig] = useState<LLMConfig | null>(null);
  const [provider, setProvider] = useState('custom');
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    settingsAPI.getLLM().then(data => {
      setConfig(data);
      form.setFieldsValue({
        api_key: data.api_key,
        base_url: data.base_url,
        model: data.model,
        temperature: data.temperature,
        max_tokens: data.max_tokens,
      });
      const matched = PROVIDERS.find(p => data.base_url?.includes(p.url.replace('https://', '').replace('http://', '').split('/')[0]));
      if (matched) setProvider(matched.value);
    }).catch(() => {
      message.warning('加载LLM配置失败');
    }).finally(() => setLoading(false));
  }, [form]);

  const handleProviderChange = (value: string) => {
    setProvider(value);
    const p = PROVIDERS.find(i => i.value === value);
    if (p && p.url) {
      form.setFieldsValue({ base_url: p.url });
      if (p.models.length > 0) {
        form.setFieldsValue({ model: p.models[0] });
      }
    }
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    setSaving(true);
    setTestResult(null);
    try {
      await settingsAPI.updateLLM(values);
      message.success('大模型配置已保存');
      const data = await settingsAPI.getLLM();
      setConfig(data);
    } catch (e) {
      message.error('保存失败: ' + (e instanceof Error ? e.message : '未知错误'));
    } finally { setSaving(false); }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await settingsAPI.testLLM();
      setTestResult({ success: true, message: `✅ 模型 ${res.model} 连接成功！\n\n回复：${res.reply}` });
    } catch (e) {
      setTestResult({ success: false, message: `❌ ${e instanceof Error ? e.message : '连接失败'}` });
    } finally { setTesting(false); }
  };

  const currentProvider = PROVIDERS.find(p => p.value === provider);

  if (loading) return <Card><Spin tip="加载配置中..." /></Card>;

  return (
    <div>
      {!config?.configured && (
        <Alert
          type="warning" showIcon
          icon={<ExclamationCircleOutlined />}
          message="大模型未配置"
          description="请配置 API Key 后，Agent 才能提供智能对话能力。支持 OpenAI、DeepSeek、Moonshot、通义千问、Ollama 等 OpenAI 兼容接口。"
          style={{ marginBottom: 16 }}
        />
      )}
      {config?.configured && (
        <Alert
          type="success" showIcon
          icon={<CheckCircleOutlined />}
          message={`大模型已配置 — 当前模型: ${config.model}`}
          style={{ marginBottom: 16 }}
        />
      )}

      <Form form={form} layout="vertical" style={{ maxWidth: 600 }}>
        <Form.Item label="选择服务商">
          <Select value={provider} onChange={handleProviderChange}
            options={PROVIDERS.map(p => ({ value: p.value, label: p.label }))} />
        </Form.Item>

        <Form.Item label="API Key" name="api_key"
          tooltip="不同服务商的 API Key 获取方式不同，请参考对应文档"
          rules={[{ required: true, message: '请输入 API Key' }]}>
          <Input.Password placeholder="sk-..." />
        </Form.Item>

        <Form.Item label="Base URL" name="base_url"
          tooltip="OpenAI 兼容接口地址，通常以 /v1 结尾"
          rules={[{ required: true, message: '请输入 Base URL' }]}>
          <Input placeholder="https://api.openai.com/v1" />
        </Form.Item>

        <Form.Item label="模型" name="model"
          rules={[{ required: true, message: '请选择或输入模型名称' }]}>
          {currentProvider && currentProvider.models.length > 0 ? (
            <Select
              showSearch
              allowClear
              placeholder="选择模型"
              options={currentProvider.models.map(m => ({ value: m, label: m }))}
            />
          ) : (
            <Input placeholder="gpt-4o" />
          )}
        </Form.Item>

        <Divider orientation="left">高级参数</Divider>

        <Form.Item label="Temperature（创造性）" name="temperature">
          <Slider min={0} max={2} step={0.1} marks={{ 0: '精确', 0.7: '平衡', 1.5: '创造', 2: '随机' }} />
        </Form.Item>

        <Form.Item label="Max Tokens（最大输出长度）" name="max_tokens">
          <InputNumber min={256} max={128000} step={256} style={{ width: '100%' }} />
        </Form.Item>

        <Form.Item>
          <Space>
            <Button type="primary" icon={<ApiOutlined />} onClick={handleSave} loading={saving}>
              保存配置
            </Button>
            <Button icon={<ThunderboltOutlined />} onClick={handleTest} loading={testing}
              disabled={!config?.configured && !form.getFieldValue('api_key')}>
              测试连接
            </Button>
          </Space>
        </Form.Item>
      </Form>

      {testResult && (
        <Alert
          type={testResult.success ? 'success' : 'error'}
          message={testResult.success ? '连接测试成功' : '连接测试失败'}
          description={<Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{testResult.message}</Paragraph>}
          showIcon
          style={{ marginTop: 16, maxWidth: 600 }}
        />
      )}

      <Divider />
      <Text type="secondary">也可通过环境变量配置：LLM_API_KEY, LLM_BASE_URL, LLM_MODEL, LLM_TEMPERATURE, LLM_MAX_TOKENS</Text>
    </div>
  );
}

export default function Settings() {
  return (
    <Card title={<><SettingOutlined /> 系统设置</>}>
      <Tabs tabPosition="left" items={[
        { key: 'llm', label: '🤖 大模型配置', children: <LLMSettings /> },
        { key: 'basic', label: '基本设置', children: (
          <Form layout="vertical" style={{ maxWidth: 500 }}>
            <Form.Item label="平台名称" initialValue="医院多智能体元宇宙"><Input /></Form.Item>
            <Form.Item label="管理员邮箱"><Input type="email" /></Form.Item>
            <Form.Item label="最大Agent数量" initialValue="500"><Input type="number" /></Form.Item>
            <Form.Item><Button type="primary" onClick={() => message.success('设置已保存')}>保存</Button></Form.Item>
          </Form>
        )},
        { key: 'security', label: '安全配置', children: (
          <Form layout="vertical" style={{ maxWidth: 500 }}>
            <Form.Item label="启用双因素认证" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item label="会话超时(分钟)" initialValue="30"><Input type="number" /></Form.Item>
            <Form.Item label="密码最小长度" initialValue="8"><Input type="number" /></Form.Item>
            <Form.Item><Button type="primary" onClick={() => message.success('安全配置已保存')}>保存</Button></Form.Item>
          </Form>
        )},
        { key: 'notify', label: '通知设置', children: (
          <Form layout="vertical" style={{ maxWidth: 500 }}>
            <Form.Item label="邮件通知" valuePropName="checked"><Switch defaultChecked /></Form.Item>
            <Form.Item label="Agent异常告警" valuePropName="checked"><Switch defaultChecked /></Form.Item>
            <Form.Item label="任务完成通知" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item><Button type="primary" onClick={() => message.success('通知设置已保存')}>保存</Button></Form.Item>
          </Form>
        )},
        { key: 'system', label: '系统信息', children: (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="平台版本">v1.0.0</Descriptions.Item>
            <Descriptions.Item label="Go版本">1.25</Descriptions.Item>
            <Descriptions.Item label="数据库">PostgreSQL 16</Descriptions.Item>
            <Descriptions.Item label="缓存">Redis 7</Descriptions.Item>
            <Descriptions.Item label="运行状态"><Tag color="green">正常</Tag></Descriptions.Item>
          </Descriptions>
        )},
      ]} />
    </Card>
  );
}
