import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, Tabs, Descriptions, Tag, Spin, Row, Col, Typography, List, Progress, Timeline, Button, Space, Empty } from 'antd';
import { RobotOutlined, FileTextOutlined, HistoryOutlined, SafetyCertificateOutlined, PlayCircleOutlined, StopOutlined } from '@ant-design/icons';
import { agentAPI } from '@/api/client';
import type { AgentInfo, AgentWorkspace, AgentMemory, AgentOS, AgentIdentity } from '@/types';

export default function AgentDetail() {
  const { agentId } = useParams<{ agentId: string }>();
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [workspace, setWorkspace] = useState<AgentWorkspace | null>(null);
  const [memories, setMemories] = useState<AgentMemory[]>([]);
  const [identity, setIdentity] = useState<AgentIdentity | null>(null);
  const [agentOS, setAgentOS] = useState<AgentOS | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [stopping, setStopping] = useState(false);

  useEffect(() => {
    if (!agentId) return;
    const fetchData = async () => {
      try {
        const [agentRes, wsRes, memRes, idRes, osRes] = await Promise.all([
          agentAPI.get(agentId),
          agentAPI.getWorkspace(agentId),
          agentAPI.getMemory(agentId),
          agentAPI.getIdentity(agentId),
          agentAPI.getOS(agentId),
        ]);
        setAgent(agentRes.agent as AgentInfo);
        setWorkspace(wsRes.workspace as AgentWorkspace);
        setMemories((memRes.memories || []) as AgentMemory[]);
        setIdentity(idRes.identity as AgentIdentity);
        setAgentOS(osRes.os as AgentOS);
      } catch { /* ignore */ } finally { setLoading(false); }
    };
    fetchData();
  }, [agentId]);

  const handleStart = async () => {
    if (!agentId) return;
    setStarting(true);
    try { 
      await agentAPI.start(agentId); 
      // 刷新数据
      const [wsRes, memRes, idRes, osRes] = await Promise.all([
        agentAPI.getWorkspace(agentId),
        agentAPI.getMemory(agentId),
        agentAPI.getIdentity(agentId),
        agentAPI.getOS(agentId),
      ]);
      setWorkspace(wsRes.workspace as AgentWorkspace);
      setMemories((memRes.memories || []) as AgentMemory[]);
      setIdentity(idRes.identity as AgentIdentity);
      setAgentOS(osRes.os as AgentOS);
    } catch { /* ignore */ } finally { setStarting(false); }
  };
  const handleStop = async () => {
    if (!agentId) return;
    setStopping(true);
    try { 
      await agentAPI.stop(agentId); 
      // 刷新数据
      const [wsRes, memRes, idRes, osRes] = await Promise.all([
        agentAPI.getWorkspace(agentId),
        agentAPI.getMemory(agentId),
        agentAPI.getIdentity(agentId),
        agentAPI.getOS(agentId),
      ]);
      setWorkspace(wsRes.workspace as AgentWorkspace);
      setMemories((memRes.memories || []) as AgentMemory[]);
      setIdentity(idRes.identity as AgentIdentity);
      setAgentOS(osRes.os as AgentOS);
    } catch { /* ignore */ } finally { setStopping(false); }
  };

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;
  if (!agent) return <Typography.Text>Agent未找到</Typography.Text>;

  return (
    <div className="fade-in">
      <Row gutter={16}>
        <Col span={8}>
          <Card>
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#1890ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: 32, color: 'white' }}>
                {agent.name[0]}
              </div>
              <Typography.Title level={4}>{agent.name}</Typography.Title>
              <Tag color={agent.status === 'active' ? 'green' : 'default'}>{agent.status}</Tag>
              <Tag color={agent.agent_type === 'coordinator' ? 'purple' : 'blue'}>{agent.agent_type}</Tag>
            </div>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="ID">{agent.agent_id}</Descriptions.Item>
              <Descriptions.Item label="类型">{agent.agent_type}</Descriptions.Item>
              <Descriptions.Item label="描述">{agent.description}</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
        <Col span={16}>
          <Tabs items={[
            { key: 'workspace', label: '工作空间', children: (
              <Row gutter={16}>
                <Col span={8}>
                  <Card size="small" title={<><FileTextOutlined /> 任务数据</>} extra={<Button type="link" size="small">新建</Button>}>
                    {workspace?.task_data && Object.keys(workspace.task_data).length > 0 ? (
                      <List size="small" dataSource={Object.entries(workspace.task_data as Record<string, unknown>)} renderItem={([k, v]) => (
                        <List.Item>
                          <Tag>{k}</Tag>
                          <Typography.Text ellipsis style={{ maxWidth: 150 }}>{String(v)}</Typography.Text>
                        </List.Item>
                      )} />
                    ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无任务" />}
                  </Card>
                </Col>
                <Col span={8}>
                  <Card size="small" title={<><FileTextOutlined /> 文件数据</>}>
                    {workspace?.file_data && Object.keys(workspace.file_data).length > 0 ? (
                      <List size="small" dataSource={Object.entries(workspace.file_data as Record<string, unknown>)} renderItem={([k, v]) => (
                        <List.Item>
                          <Tag color="blue">{k}</Tag>
                          <Typography.Text ellipsis style={{ maxWidth: 150 }}>{String(v)}</Typography.Text>
                        </List.Item>
                      )} />
                    ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无文件" />}
                  </Card>
                </Col>
                <Col span={8}>
                  <Card size="small" title={<><FileTextOutlined /> 流程数据</>}>
                    {workspace?.process_data && Object.keys(workspace.process_data).length > 0 ? (
                      <List size="small" dataSource={Object.entries(workspace.process_data as Record<string, unknown>)} renderItem={([k, v]) => (
                        <List.Item>
                          <Tag color="green">{k}</Tag>
                          <Typography.Text ellipsis style={{ maxWidth: 150 }}>{String(v)}</Typography.Text>
                        </List.Item>
                      )} />
                    ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无流程" />}
                  </Card>
                </Col>
              </Row>
            )},
            { key: 'memory', label: '记忆系统', children: (
              <List dataSource={memories} renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta
                    title={<Tag color={item.memory_type === 'long_term' ? 'blue' : item.memory_type === 'chat' ? 'green' : 'default'}>{item.memory_type}</Tag>}
                    description={<><div>{item.content}</div><div style={{ fontSize: 11, color: '#999', marginTop: 4 }}>{item.created_at}</div></>}
                  />
                </List.Item>
              )} locale={{ emptyText: '暂无记忆数据' }} />
            )},
            { key: 'identity', label: '身份系统', children: (
              <Row gutter={16}>
                <Col span={8}>
                  <Card size="small" title={<><SafetyCertificateOutlined /> 权限矩阵</>}>
                    {identity?.permissions && Object.keys(identity.permissions).length > 0 ? (
                      <List size="small" dataSource={Object.entries(identity.permissions)} renderItem={([perm, val]) => (
                        <List.Item>
                          <Tag color={val ? 'green' : 'red'}>{perm}</Tag>
                          <span>{val ? '✓ 允许' : '✗ 拒绝'}</span>
                        </List.Item>
                      )} />
                    ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无权限配置" />}
                  </Card>
                </Col>
                <Col span={8}>
                  <Card size="small" title={<><SafetyCertificateOutlined /> 访问范围</>}>
                    {identity?.access_scope && Object.keys(identity.access_scope).length > 0 ? (
                      <List size="small" dataSource={Object.entries(identity.access_scope)} renderItem={([k, v]) => (
                        <List.Item>
                          <Tag>{k}</Tag>
                          <Typography.Text ellipsis>{String(v)}</Typography.Text>
                        </List.Item>
                      )} />
                    ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无范围配置" />}
                  </Card>
                </Col>
                <Col span={8}>
                  <Card size="small" title={<><SafetyCertificateOutlined /> 安全策略</>}>
                    {identity?.security_policy && Object.keys(identity.security_policy).length > 0 ? (
                      <List size="small" dataSource={Object.entries(identity.security_policy)} renderItem={([k, v]) => (
                        <List.Item>
                          <Tag color="orange">{k}</Tag>
                          <span>{v ? '启用' : '禁用'}</span>
                        </List.Item>
                      )} />
                    ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无安全策略" />}
                  </Card>
                </Col>
              </Row>
            )},
            { key: 'os', label: '操作系统', children: (
              <Row gutter={16}>
                <Col span={24}>
                  <Card size="small" title={<><RobotOutlined /> 运行状态</>} extra={
                    <Space>
                      <Button type="primary" icon={<PlayCircleOutlined />} loading={starting} onClick={handleStart}>启动</Button>
                      <Button danger icon={<StopOutlined />} loading={stopping} onClick={handleStop}>停止</Button>
                    </Space>
                  }>
                    <Row gutter={16}>
                      <Col span={6}>
                        <Progress type="circle" percent={agentOS?.run_status === 'running' ? 100 : 0} status={agentOS?.run_status === 'running' ? 'success' : 'exception'} />
                        <div style={{ textAlign: 'center', marginTop: 8 }}>
                          <Tag color={agentOS?.run_status === 'running' ? 'green' : 'default'}>{agentOS?.run_status || 'idle'}</Tag>
                        </div>
                      </Col>
                      <Col span={18}>
                        <Typography.Title level={5}>工具列表</Typography.Title>
                        {agentOS?.tool_list && (agentOS.tool_list as any[]).length > 0 ? (
                          <Space wrap>
                            {(agentOS.tool_list as any[]).map((tool: any, i: number) => (
                              <Tag key={i} color="blue">{tool.name || tool}</Tag>
                            ))}
                          </Space>
                        ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无工具" />}
                      </Col>
                    </Row>
                  </Card>
                </Col>
                <Col span={24}>
                  <Card size="small" title={<><HistoryOutlined /> 执行日志</>}>
                    {agentOS?.execution_log && (agentOS.execution_log as any[]).length > 0 ? (
                      <Timeline items={(agentOS.execution_log as any[]).slice(0, 10).map((log: any) => ({
                        color: log.level === 'error' ? 'red' : log.level === 'warn' ? 'orange' : 'blue',
                        children: <><div>{log.action || log.message || JSON.stringify(log)}</div><Typography.Text type="secondary" style={{ fontSize: 12 }}>{log.timestamp || log.time || ''}</Typography.Text></>,
                      }))} />
                    ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无执行日志" />}
                  </Card>
                </Col>
              </Row>
            )},
          ]} />
        </Col>
      </Row>
    </div>
  );
}
