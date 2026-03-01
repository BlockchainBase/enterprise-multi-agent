import { useState, useRef, useEffect, useMemo, useCallback, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMediaQuery } from 'react-responsive';
import type { MediaQueryAllQueryable } from 'react-responsive';
import { 
  OrbitControls, Text, Html, ContactShadows,
  Float, Sparkles, Stars
} from '@react-three/drei';
import * as THREE from 'three';
import { Card, Row, Col, Statistic, Tag, Spin, Button, Badge, List, Typography, Space } from 'antd';
import { 
  RobotOutlined, MedicineBoxOutlined, CloseCircleOutlined, CheckCircleOutlined,
  ReloadOutlined, UserOutlined, ThunderboltOutlined, LoginOutlined, TeamOutlined,
  FunctionOutlined, NodeIndexOutlined, ApartmentOutlined, CrownOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { agentAPI } from '@/api/client';

const { Title } = Typography;

// 类型定义
interface AgentInfo {
  agent_id: string;
  name: string;
  agent_type: string;
  status: string;
  description?: string;
}

interface Department {
  name: string;
  color: string;
}

interface SystemStats {
  total_agents: number;
  active_agents: number;
  total_skills: number;
  total_patients: number;
}

// 颜色配置
const COLORS = {
  coordinator: '#722ed1',
  professional: '#1890ff',
  patient: '#52c41a',
  offline: '#d9d9d9',
};

// 科室数据 - 调整位置到建筑附近
const DEPARTMENTS = [
  { name: '神经内科', color: '#1890ff' },
  { name: '心内科', color: '#ff4d4f' },
  { name: '骨科', color: '#52c41a' },
  { name: '儿科', color: '#faad14' },
  { name: '产科', color: '#eb2f96' },
];

// 材质
function useMaterials() {
  return useMemo(() => ({
    ground: new THREE.MeshStandardMaterial({ color: '#c8d6e5', roughness: 0.8 }),
    grass: new THREE.MeshStandardMaterial({ color: '#2d5a27', roughness: 0.9 }),
    road: new THREE.MeshStandardMaterial({ color: '#3d3d3d', roughness: 0.95 }),
    wall: new THREE.MeshStandardMaterial({ color: '#f5f5dc', roughness: 0.6 }),
    wallGray: new THREE.MeshStandardMaterial({ color: '#e8e8e8', roughness: 0.7 }),
    wallRed: new THREE.MeshStandardMaterial({ color: '#ffeaea', roughness: 0.7 }),
    wallPurple: new THREE.MeshStandardMaterial({ color: '#f3e5f5', roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: '#87ceeb', emissive: '#4a90a4', emissiveIntensity: 0.2, roughness: 0.1, metalness: 0.9, transparent: true, opacity: 0.7 }),
    door: new THREE.MeshStandardMaterial({ color: '#8b4513', roughness: 0.5 }),
    roof: new THREE.MeshStandardMaterial({ color: '#4a5568', roughness: 0.6 }),
    windowFrame: new THREE.MeshStandardMaterial({ color: '#2c3e50', roughness: 0.5 }),
  }), []);
}

// 窗户组件
function Window({ position, color = '#87ceeb' }: { position: [number, number, number], color?: string }) {
  const glassMat = useMemo(() => new THREE.MeshStandardMaterial({ 
    color, emissive: color, emissiveIntensity: 0.15, roughness: 0.05, metalness: 0.95, transparent: true, opacity: 0.75 
  }), [color]);
  
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[0.8, 1, 0.05]} />
        <primitive object={glassMat} attach="material" />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[0.85, 1.05, 0.02]} />
        <meshStandardMaterial color="#2c3e50" roughness={0.5} />
      </mesh>
    </group>
  );
}

// 树木组件
function Tree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      {/* 树干 */}
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 1.2, 8]} />
        <meshStandardMaterial color="#5d4037" roughness={0.9} />
      </mesh>
      {/* 树冠 */}
      <mesh position={[0, 1.6, 0]}>
        <sphereGeometry args={[0.6, 8, 6]} />
        <meshStandardMaterial color="#2e7d32" roughness={0.85} />
      </mesh>
      <mesh position={[0.25, 1.3, 0.2]}>
        <sphereGeometry args={[0.4, 8, 6]} />
        <meshStandardMaterial color="#388e3c" roughness={0.85} />
      </mesh>
      <mesh position={[-0.2, 1.4, -0.15]}>
        <sphereGeometry args={[0.45, 8, 6]} />
        <meshStandardMaterial color="#1b5e20" roughness={0.85} />
      </mesh>
    </group>
  );
}

// 路灯组件
function StreetLight({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* 灯杆 */}
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[0.04, 0.06, 3, 8]} />
        <meshStandardMaterial color="#616161" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* 灯臂 */}
      <mesh position={[0.3, 2.9, 0]} rotation={[0, 0, -0.3]}>
        <cylinderGeometry args={[0.03, 0.03, 0.7, 6]} />
        <meshStandardMaterial color="#616161" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* 灯头 */}
      <mesh position={[0.55, 2.85, 0]}>
        <boxGeometry args={[0.3, 0.08, 0.15]} />
        <meshStandardMaterial color="#ffd54f" emissive="#ffd54f" emissiveIntensity={0.6} />
      </mesh>
      {/* 灯柱底座 */}
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.1, 8]} />
        <meshStandardMaterial color="#424242" metalness={0.6} />
      </mesh>
    </group>
  );
}

// 长椅组件
function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* 座面 */}
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.8, 0.05, 0.3]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.8} />
      </mesh>
      {/* 靠背 */}
      <mesh position={[0, 0.5, -0.12]}>
        <boxGeometry args={[0.8, 0.35, 0.04]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.8} />
      </mesh>
      {/* 腿 */}
      {[-0.3, 0.3].map((x, i) => (
        <mesh key={i} position={[x, 0.15, 0]}>
          <boxGeometry args={[0.04, 0.3, 0.25]} />
          <meshStandardMaterial color="#424242" metalness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

// 汽车组件
function Car({ position, color = '#1565c0', rotation = 0 }: { position: [number, number, number]; color?: string; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* 车身 */}
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.8, 0.3, 1.6]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.6} />
      </mesh>
      {/* 车顶 */}
      <mesh position={[0, 0.5, -0.1]}>
        <boxGeometry args={[0.7, 0.25, 0.9]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.6} />
      </mesh>
      {/* 车窗 */}
      <mesh position={[0, 0.5, -0.1]}>
        <boxGeometry args={[0.72, 0.2, 0.85]} />
        <meshStandardMaterial color="#90caf9" roughness={0.1} metalness={0.9} transparent opacity={0.7} />
      </mesh>
      {/* 车轮 */}
      {[[-0.4, 0.1, 0.5], [0.4, 0.1, 0.5], [-0.4, 0.1, -0.5], [0.4, 0.1, -0.5]].map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.1, 0.08, 12]} />
          <meshStandardMaterial color="#212121" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// 救护车
function Ambulance({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* 车身 */}
      <mesh position={[0, 0.35, 0]}>
        <boxGeometry args={[1, 0.5, 2]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>
      {/* 车顶 */}
      <mesh position={[0, 0.65, -0.3]}>
        <boxGeometry args={[0.9, 0.1, 1.2]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>
      {/* 红色条纹 */}
      <mesh position={[0.51, 0.35, 0]}>
        <boxGeometry args={[0.01, 0.15, 1.8]} />
        <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[-0.51, 0.35, 0]}>
        <boxGeometry args={[0.01, 0.15, 1.8]} />
        <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={0.3} />
      </mesh>
      {/* 警灯 */}
      <mesh position={[0, 0.75, 0.2]}>
        <boxGeometry args={[0.3, 0.1, 0.15]} />
        <meshStandardMaterial color="#ff1744" emissive="#ff1744" emissiveIntensity={0.8} />
      </mesh>
      {/* 车轮 */}
      {[[-0.5, 0.1, 0.65], [0.5, 0.1, 0.65], [-0.5, 0.1, -0.65], [0.5, 0.1, -0.65]].map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.12, 0.12, 0.08, 12]} />
          <meshStandardMaterial color="#212121" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// 花坛组件
function FlowerBed({ position, width = 2 }: { position: [number, number, number]; width?: number }) {
  return (
    <group position={position}>
      {/* 花坛边框 */}
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[width, 0.2, 0.6]} />
        <meshStandardMaterial color="#795548" roughness={0.8} />
      </mesh>
      {/* 泥土 */}
      <mesh position={[0, 0.18, 0]}>
        <boxGeometry args={[width - 0.08, 0.05, 0.5]} />
        <meshStandardMaterial color="#3e2723" roughness={0.95} />
      </mesh>
      {/* 花朵 */}
      {Array.from({ length: Math.floor(width * 2) }).map((_, i) => (
        <mesh key={i} position={[-width/2 + 0.3 + i * 0.5, 0.35, ((i % 3) - 1) * 0.12]}>
          <sphereGeometry args={[0.08, 6, 6]} />
          <meshStandardMaterial color={['#e91e63', '#ff9800', '#ffeb3b', '#9c27b0'][i % 4]} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

// 入口雨棚组件
function Canopy({ position, width = 1.8, depth = 1.2 }: { position: [number, number, number]; width?: number; depth?: number }) {
  return (
    <group position={position}>
      {/* 棚顶 */}
      <mesh position={[0, 0, 0]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[width, 0.05, depth]} />
        <meshStandardMaterial color="#e0e0e0" metalness={0.4} roughness={0.5} transparent opacity={0.85} />
      </mesh>
      {/* 支撑柱 */}
      {[-width/2 + 0.1, width/2 - 0.1].map((x, i) => (
        <mesh key={i} position={[x, -0.5, depth/2 - 0.1]}>
          <cylinderGeometry args={[0.03, 0.03, 1, 6]} />
          <meshStandardMaterial color="#9e9e9e" metalness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

// 门诊楼
function OutpatientBuilding() {
  const m = useMaterials();
  const w = 8, h = 4, d = 5;
  
  return (
    <group position={[-8, 0, -4]}>
      {/* 主楼体 */}
      <mesh position={[0, h/2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <primitive object={m.wall} attach="material" />
      </mesh>
      {/* 屋顶 */}
      <mesh position={[0, h + 0.15, 0]}>
        <boxGeometry args={[w + 0.2, 0.3, d + 0.2]} />
        <primitive object={m.roof} attach="material" />
      </mesh>
      {/* 楼层分隔线 */}
      <mesh position={[0, 2.1, d/2 + 0.01]}>
        <boxGeometry args={[w, 0.04, 0.01]} />
        <meshStandardMaterial color="#bdbdbd" />
      </mesh>
      {/* 窗户 - 2层x5列 */}
      {[-3, -1.5, 0, 1.5, 3].flatMap(x => [1.2, 3].map(y => [x, y] as [number, number])).map(([x, y], i) => (
        <Window key={i} position={[x, y - h/2 + 0.5, d/2 + 0.03]} />
      ))}
      {/* 入口门 */}
      <mesh position={[0, 0.7, d/2 + 0.2]}>
        <boxGeometry args={[1.2, 1.4, 0.2]} />
        <primitive object={m.door} attach="material" />
      </mesh>
      {/* 入口雨棚 */}
      <Canopy position={[0, 1.6, d/2 + 0.7]} />
      {/* 楼体装饰线条 */}
      <mesh position={[0, h/2, d/2 + 0.01]}>
        <boxGeometry args={[w - 0.2, 0.05, 0.01]} />
        <meshStandardMaterial color="#d4c4a8" roughness={0.6} />
      </mesh>
      {/* 屋顶空调外机 */}
      {[-2.5, 2.5].map((x, i) => (
        <mesh key={i} position={[x, h + 0.5, -1]}>
          <boxGeometry args={[0.6, 0.4, 0.4]} />
          <meshStandardMaterial color="#bdbdbd" roughness={0.6} metalness={0.3} />
        </mesh>
      ))}
      {/* 科室标注 */}
      <Text position={[0, h + 0.8, 0]} fontSize={0.35} color="#1890ff" anchorX="center">门诊楼</Text>
      <Text position={[0, h + 0.35, d/2 + 0.1]} fontSize={0.2} color="#666" anchorX="center">神经内科/心内科/骨科/儿科/产科</Text>
    </group>
  );
}

// 住院楼
function InpatientBuilding() {
  const m = useMaterials();
  const w = 8, h = 5, d = 5;
  
  return (
    <group position={[8, 0, -4]}>
      <mesh position={[0, h/2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <primitive object={m.wallGray} attach="material" />
      </mesh>
      <mesh position={[0, h + 0.15, 0]}>
        <boxGeometry args={[w + 0.2, 0.3, d + 0.2]} />
        <meshStandardMaterial color="#52c41a" roughness={0.6} />
      </mesh>
      {/* 楼层分隔线 */}
      <mesh position={[0, 2.5, d/2 + 0.01]}>
        <boxGeometry args={[w, 0.04, 0.01]} />
        <meshStandardMaterial color="#bdbdbd" />
      </mesh>
      {/* 窗户 - 2层x5列 */}
      {[-3, -1.5, 0, 1.5, 3].flatMap(x => [1.5, 3.5].map(y => [x, y] as [number, number])).map(([x, y], i) => (
        <Window key={i} position={[x, y - h/2 + 0.5, d/2 + 0.03]} color="#a8d5e5" />
      ))}
      {/* 阳台 */}
      <mesh position={[w/2 + 0.15, 2, 0]}>
        <boxGeometry args={[0.3, 1.2, d - 0.5]} />
        <meshStandardMaterial color="#d4c4a8" roughness={0.7} />
      </mesh>
      {/* 入口雨棚 */}
      <Canopy position={[0, 1.6, d/2 + 0.7]} />
      {/* 屋顶空调外机 */}
      {[-2.5, 0, 2.5].map((x, i) => (
        <mesh key={i} position={[x, h + 0.5, -1.5]}>
          <boxGeometry args={[0.6, 0.4, 0.4]} />
          <meshStandardMaterial color="#bdbdbd" roughness={0.6} metalness={0.3} />
        </mesh>
      ))}
      {/* 排水管 */}
      <mesh position={[w/2 - 0.05, h/2, d/2 + 0.03]}>
        <boxGeometry args={[0.06, h, 0.06]} />
        <meshStandardMaterial color="#78909c" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* 科室标注 */}
      <Text position={[0, h + 0.8, 0]} fontSize={0.35} color="#52c41a" anchorX="center">住院楼</Text>
      <Text position={[0, h + 0.35, d/2 + 0.1]} fontSize={0.2} color="#666" anchorX="center">内科/外科/妇产科</Text>
    </group>
  );
}

// 急诊楼
function EmergencyBuilding() {
  const m = useMaterials();
  const w = 6, h = 3.5, d = 4;
  
  return (
    <group position={[-8, 0, 5]}>
      <mesh position={[0, h/2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <primitive object={m.wallRed} attach="material" />
      </mesh>
      <mesh position={[0, h + 0.15, 0]}>
        <boxGeometry args={[w + 0.2, 0.3, d + 0.2]} />
        <meshStandardMaterial color="#c0392b" roughness={0.6} />
      </mesh>
      {/* 窗户 - 1层x4列 */}
      {[-2, -0.7, 0.7, 2].map((x, i) => (
        <Window key={i} position={[x, 2.2 - h/2 + 0.5, d/2 + 0.03]} color="#ffb3b3" />
      ))}
      {/* 急诊入口 */}
      <mesh position={[0, 0.6, d/2 + 0.15]}>
        <boxGeometry args={[1.2, 1.2, 0.15]} />
        <meshStandardMaterial color="#ff4d4f" roughness={0.5} />
      </mesh>
      {/* 急诊入口雨棚 - 更大 */}
      <Canopy position={[0, 1.8, d/2 + 0.9]} width={2.5} depth={1.5} />
      {/* 红十字标志 */}
      <mesh position={[0, 0.6, d/2 + 0.2]}>
        <boxGeometry args={[0.6, 0.12, 0.02]} />
        <meshStandardMaterial color="#fff" emissive="#ff0000" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0, 0.6, d/2 + 0.2]}>
        <boxGeometry args={[0.12, 0.6, 0.02]} />
        <meshStandardMaterial color="#fff" emissive="#ff0000" emissiveIntensity={0.6} />
      </mesh>
      {/* 屋顶空调外机 */}
      <mesh position={[1.5, h + 0.5, -0.5]}>
        <boxGeometry args={[0.6, 0.4, 0.4]} />
        <meshStandardMaterial color="#bdbdbd" roughness={0.6} metalness={0.3} />
      </mesh>
      {/* 科室标注 */}
      <Text position={[0, h + 0.8, 0]} fontSize={0.35} color="#ff4d4f" anchorX="center">急诊科</Text>
    </group>
  );
}

// 医技楼
function TechBuilding() {
  const m = useMaterials();
  const w = 6, h = 4, d = 4;
  
  return (
    <group position={[8, 0, 5]}>
      <mesh position={[0, h/2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <primitive object={m.wallPurple} attach="material" />
      </mesh>
      <mesh position={[0, h + 0.15, 0]}>
        <boxGeometry args={[w + 0.2, 0.3, d + 0.2]} />
        <meshStandardMaterial color="#7b1fa2" roughness={0.6} />
      </mesh>
      {/* 楼层分隔线 */}
      <mesh position={[0, 2, d/2 + 0.01]}>
        <boxGeometry args={[w, 0.04, 0.01]} />
        <meshStandardMaterial color="#bdbdbd" />
      </mesh>
      {/* 窗户 - 2层x4列 */}
      {[-2, -0.7, 0.7, 2].flatMap(x => [1.2, 2.8].map(y => [x, y] as [number, number])).map(([x, y], i) => (
        <Window key={i} position={[x, y - h/2 + 0.5, d/2 + 0.03]} color="#d4a5e5" />
      ))}
      {/* 入口 */}
      <mesh position={[0, 0.6, d/2 + 0.15]}>
        <boxGeometry args={[1.2, 1.2, 0.15]} />
        <meshStandardMaterial color="#722ed1" roughness={0.5} />
      </mesh>
      {/* 入口雨棚 */}
      <Canopy position={[0, 1.6, d/2 + 0.7]} />
      {/* 屋顶空调外机 */}
      {[-1.5, 1.5].map((x, i) => (
        <mesh key={i} position={[x, h + 0.5, -0.8]}>
          <boxGeometry args={[0.6, 0.4, 0.4]} />
          <meshStandardMaterial color="#bdbdbd" roughness={0.6} metalness={0.3} />
        </mesh>
      ))}
      {/* 科室标注 */}
      <Text position={[0, h + 0.8, 0]} fontSize={0.35} color="#722ed1" anchorX="center">医技楼</Text>
      <Text position={[0, h + 0.35, d/2 + 0.1]} fontSize={0.2} color="#666" anchorX="center">检验科/影像科</Text>
    </group>
  );
}

// 医院场景 - 扩大场地
function HospitalBuilding() {
  const m = useMaterials();
  
  return (
    <group position={[0, 0, 0]}>
      <OutpatientBuilding />
      <InpatientBuilding />
      <EmergencyBuilding />
      <TechBuilding />
      
      {/* 地面 - 扩大 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[50, 35]} />
        <primitive object={m.ground} attach="material" />
      </mesh>
      
      {/* 草地 - 前后分布 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -10]}>
        <planeGeometry args={[50, 12]} />
        <primitive object={m.grass} attach="material" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 12]}>
        <planeGeometry args={[50, 8]} />
        <primitive object={m.grass} attach="material" />
      </mesh>
      
      {/* 主干道 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[5, 28]} />
        <primitive object={m.road} attach="material" />
      </mesh>
      
      {/* 侧路 - 门诊楼前 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-8, 0.02, 0.5]}>
        <planeGeometry args={[3, 20]} />
        <meshStandardMaterial color="#4a4a4a" roughness={0.9} />
      </mesh>
      
      {/* 侧路 - 住院楼前 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[8, 0.02, 0.5]}>
        <planeGeometry args={[3, 20]} />
        <meshStandardMaterial color="#4a4a4a" roughness={0.9} />
      </mesh>
      
      {/* 入口标识 - 保留但移到大门附近 */}
      <mesh position={[0, 0.3, 10]}>
        <boxGeometry args={[4, 0.8, 0.15]} />
        <meshStandardMaterial color="#1890ff" emissive="#1890ff" emissiveIntensity={0.3} />
      </mesh>
      <Text position={[0, 0.5, 10.1]} fontSize={0.25} color="#fff" anchorX="center">入口 EXIT</Text>
      
      {/* 围墙 - 四面围合（正面留有大门入口，与大门无缝连接） */}
      <Fence start={[-22, 0, -12]} end={[22, 0, -12]} />
      {/* 正面围墙两段分别连接到大门两侧门柱 */}
      <Fence start={[-22, 0, 12]} end={[-3.7, 0, 12]} />
      <Fence start={[3.7, 0, 12]} end={[22, 0, 12]} />
      <Fence start={[-22, 0, -12]} end={[-22, 0, 12]} />
      <Fence start={[22, 0, -12]} end={[22, 0, 12]} />
      
      {/* 医院大门 */}
      <HospitalGate />
      
      {/* 侧门 */}
      <SideGate position={[-18, 0, 0]} />
      <SideGate position={[18, 0, 0]} />
      
      {/* 路灯 - 沿主干道 */}
      {[-6, -2, 2, 6].map((z, i) => (
        <StreetLight key={`light-l-${i}`} position={[-2.8, 0, z]} />
      ))}
      {[-6, -2, 2, 6].map((z, i) => (
        <StreetLight key={`light-r-${i}`} position={[2.8, 0, z]} />
      ))}
      
      {/* 树木 - 沿围墙内侧 */}
      {[-18, -14, -10, 10, 14, 18].map((x, i) => (
        <Tree key={`tree-back-${i}`} position={[x, 0, -10]} scale={0.9 + (i % 3) * 0.15} />
      ))}
      {[-18, -14, 14, 18].map((x, i) => (
        <Tree key={`tree-front-${i}`} position={[x, 0, 10]} scale={0.8 + (i % 3) * 0.15} />
      ))}
      {/* 树木 - 建筑之间 */}
      <Tree position={[-3, 0, -4]} scale={1.1} />
      <Tree position={[3, 0, -4]} scale={1.0} />
      <Tree position={[-3, 0, 5]} scale={0.9} />
      <Tree position={[3, 0, 5]} scale={1.0} />
      {/* 树木 - 围墙边 */}
      <Tree position={[-20, 0, -8]} scale={1.2} />
      <Tree position={[-20, 0, 8]} scale={1.0} />
      <Tree position={[20, 0, -8]} scale={1.1} />
      <Tree position={[20, 0, 8]} scale={0.9} />
      
      {/* 花坛 - 建筑入口两侧 */}
      <FlowerBed position={[-9.5, 0, -1]} />
      <FlowerBed position={[-6.5, 0, -1]} />
      <FlowerBed position={[6.5, 0, -1]} />
      <FlowerBed position={[9.5, 0, -1]} />
      
      {/* 长椅 - 花园区域 */}
      <Bench position={[-15, 0, -3]} rotation={Math.PI / 2} />
      <Bench position={[-15, 0, 3]} rotation={Math.PI / 2} />
      <Bench position={[15, 0, -3]} rotation={-Math.PI / 2} />
      <Bench position={[15, 0, 3]} rotation={-Math.PI / 2} />
      
      {/* 停车场 - 右侧区域 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[16, 0.025, -6]}>
        <planeGeometry args={[8, 6]} />
        <meshStandardMaterial color="#555555" roughness={0.95} />
      </mesh>
      {/* 停车位标线 */}
      {[-2.5, -1, 0.5, 2].map((x, i) => (
        <mesh key={`park-line-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[16 + x, 0.03, -6]}>
          <planeGeometry args={[0.04, 4]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      {/* 停放的汽车 */}
      <Car position={[14.2, 0, -6]} color="#1565c0" />
      <Car position={[15.7, 0, -5.8]} color="#e53935" />
      <Car position={[17.2, 0, -6.2]} color="#f5f5f5" />
      
      {/* 救护车 - 急诊楼前 */}
      <Ambulance position={[-8, 0, 8]} />
      
      {/* 道路标线 - 主干道中线 */}
      {[-5, -3, -1, 1, 3, 5, 7, 9].map((z, i) => (
        <mesh key={`lane-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, z]}>
          <planeGeometry args={[0.08, 0.8]} />
          <meshStandardMaterial color="#ffd54f" />
        </mesh>
      ))}
      
      {/* 导向标识牌 */}
      <group position={[-2, 0, 8]}>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.6, 6]} />
          <meshStandardMaterial color="#616161" metalness={0.6} />
        </mesh>
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[1, 0.4, 0.05]} />
          <meshStandardMaterial color="#1565c0" />
        </mesh>
        <Text position={[0, 1.55, 0.03]} fontSize={0.12} color="#fff" anchorX="center">← 急诊   门诊 →</Text>
      </group>
      <group position={[2, 0, 8]}>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.6, 6]} />
          <meshStandardMaterial color="#616161" metalness={0.6} />
        </mesh>
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[1, 0.4, 0.05]} />
          <meshStandardMaterial color="#1565c0" />
        </mesh>
        <Text position={[0, 1.55, 0.03]} fontSize={0.12} color="#fff" anchorX="center">← 住院   医技 →</Text>
      </group>
    </group>
  );
}

// Agent节点
function AgentNode({ agent, position, onClick }: { agent: AgentInfo; position: [number, number, number]; onClick: () => void }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  
  const color = agent.status === 'active' 
    ? (agent.agent_type === 'coordinator' ? COLORS.coordinator : 
       agent.agent_type === 'patient' ? COLORS.patient : COLORS.professional)
    : COLORS.offline;
  
  useFrame(() => {
    if (meshRef.current) meshRef.current.rotation.y += 0.01;
  });

  return (
    <Float speed={2} rotationIntensity={0.2} floatIntensity={0.5}>
      <group position={position}>
        <mesh ref={meshRef} onClick={onClick} onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>
          <sphereGeometry args={[0.35, 32, 32]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={hovered ? 0.5 : 0.2} roughness={0.3} metalness={0.5} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.015, 16, 100]} />
          <meshStandardMaterial color={color} transparent opacity={0.5} />
        </mesh>
        <Text position={[0, 0.6, 0]} fontSize={0.18} color="#333" anchorX="center">{agent.name.slice(0, 5)}</Text>
        {hovered && (
          <Html position={[0, 0.9, 0]} center>
            <div style={{ background: 'rgba(0,0,0,0.85)', color: '#fff', padding: '8px 12px', borderRadius: '6px', fontSize: 12, whiteSpace: 'nowrap' }}>
              <div style={{ fontWeight: 'bold' }}>{agent.name}</div>
              <div>类型: {agent.agent_type}</div>
              <div>状态: {agent.status === 'active' ? '🟢 在线' : '🔴 离线'}</div>
            </div>
          </Html>
        )}
      </group>
    </Float>
  );
}

// 围墙组件 - 栅栏式
function Fence({ start, end, height = 1.2 }: { start: [number, number, number]; end: [number, number, number]; height?: number }) {
  const startVec = new THREE.Vector3(...start);
  const endVec = new THREE.Vector3(...end);
  const length = startVec.distanceTo(endVec);
  const midPoint = new THREE.Vector3().addVectors(startVec, endVec).multiplyScalar(0.5);
  const angle = Math.atan2(endVec.z - startVec.z, endVec.x - startVec.x);
  
  return (
    <group position={[midPoint.x, height / 2, midPoint.z]} rotation={[0, angle, 0]}>
      {/* 横梁 */}
      <mesh position={[0, height * 0.7, 0]}>
        <boxGeometry args={[length, 0.05, 0.05]} />
        <meshStandardMaterial color="#4a4a4a" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, height * 0.3, 0]}>
        <boxGeometry args={[length, 0.05, 0.05]} />
        <meshStandardMaterial color="#4a4a4a" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* 立柱 */}
      {Array.from({ length: Math.floor(length / 1.5) + 1 }).map((_, i) => {
        const x = -length / 2 + i * 1.5;
        return (
          <mesh key={i} position={[x, 0, 0]}>
            <boxGeometry args={[0.08, height, 0.08]} />
            <meshStandardMaterial color="#5a5a5a" metalness={0.5} roughness={0.5} />
          </mesh>
        );
      })}
    </group>
  );
}

// 医院大门
function HospitalGate() {
  return (
    <group position={[0, 0, 12]}>
      {/* 门柱左侧 */}
      <mesh position={[-3.5, 1.5, 0]}>
        <boxGeometry args={[0.4, 3, 0.4]} />
        <meshStandardMaterial color="#8b4513" roughness={0.7} />
      </mesh>
      {/* 门柱右侧 */}
      <mesh position={[3.5, 1.5, 0]}>
        <boxGeometry args={[0.4, 3, 0.4]} />
        <meshStandardMaterial color="#8b4513" roughness={0.7} />
      </mesh>
      {/* 门楣 */}
      <mesh position={[0, 3.15, 0]}>
        <boxGeometry args={[7.4, 0.4, 0.6]} />
        <meshStandardMaterial color="#8b4513" roughness={0.6} />
      </mesh>
      {/* 医院招牌 */}
      <mesh position={[0, 2.5, 0.35]}>
        <boxGeometry args={[5.5, 1.2, 0.08]} />
        <meshStandardMaterial color="#1a1a2e" roughness={0.3} metalness={0.5} />
      </mesh>
      {/* 红十字标志 */}
      <mesh position={[-1.8, 2.7, 0.42]}>
        <boxGeometry args={[0.15, 0.4, 0.02]} />
        <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[-1.8, 2.7, 0.42]}>
        <boxGeometry args={[0.4, 0.15, 0.02]} />
        <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={0.5} />
      </mesh>
      <Text position={[0, 2.7, 0.4]} fontSize={0.35} color="#e94560" anchorX="center" fontWeight="bold">四川仁爱智能体医院</Text>
      <Text position={[0, 2.3, 0.4]} fontSize={0.17} color="#ffd700" anchorX="center">SICHUAN RENAI AI AGENT HOSPITAL</Text>
      {/* 门牌灯箱 */}
      <mesh position={[-3.5, 0.8, 0.25]}>
        <boxGeometry args={[0.3, 0.6, 0.08]} />
        <meshStandardMaterial color="#ff4d4f" emissive="#ff4d4f" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[3.5, 0.8, 0.25]}>
        <boxGeometry args={[0.3, 0.6, 0.08]} />
        <meshStandardMaterial color="#52c41a" emissive="#52c41a" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

// 侧门
function SideGate({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[0.2, 1.8, 0.2]} />
        <meshStandardMaterial color="#4a4a4a" metalness={0.5} />
      </mesh>
      <mesh position={[1.5, 0.9, 0]}>
        <boxGeometry args={[0.2, 1.8, 0.2]} />
        <meshStandardMaterial color="#4a4a4a" metalness={0.5} />
      </mesh>
      <mesh position={[0.75, 1.95, 0]}>
        <boxGeometry args={[1.7, 0.2, 0.15]} />
        <meshStandardMaterial color="#4a4a4a" metalness={0.5} />
      </mesh>
    </group>
  );
}

// 行走人物组件
function WalkingPerson({ path, speed = 0.5, color = '#ffffff', headColor = '#ffcc88' }: { path: [number, number, number][]; speed?: number; color?: string; headColor?: string }) {
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(Math.random());
  const directionRef = useRef(1);

  useFrame((_, delta) => {
    if (!groupRef.current || path.length < 2) return;
    progressRef.current += delta * speed * 0.1 * directionRef.current;
    if (progressRef.current >= 1) { progressRef.current = 1; directionRef.current = -1; }
    if (progressRef.current <= 0) { progressRef.current = 0; directionRef.current = 1; }

    const t = progressRef.current;
    const totalSegments = path.length - 1;
    const segFloat = t * totalSegments;
    const segIdx = Math.min(Math.floor(segFloat), totalSegments - 1);
    const segT = segFloat - segIdx;
    const p0 = path[segIdx];
    const p1 = path[segIdx + 1];
    groupRef.current.position.set(
      p0[0] + (p1[0] - p0[0]) * segT,
      p0[1] + (p1[1] - p0[1]) * segT,
      p0[2] + (p1[2] - p0[2]) * segT,
    );
    const angle = Math.atan2(p1[0] - p0[0], p1[2] - p0[2]) * directionRef.current;
    groupRef.current.rotation.y = directionRef.current > 0 ? angle : angle + Math.PI;
    // Walk bob
    groupRef.current.position.y += Math.abs(Math.sin(progressRef.current * 40)) * 0.03;
  });

  return (
    <group ref={groupRef}>
      {/* 头 */}
      <mesh position={[0, 0.9, 0]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial color={headColor} />
      </mesh>
      {/* 身体 */}
      <mesh position={[0, 0.6, 0]}>
        <boxGeometry args={[0.18, 0.35, 0.1]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {/* 腿 */}
      <mesh position={[-0.04, 0.3, 0]}>
        <boxGeometry args={[0.06, 0.3, 0.06]} />
        <meshStandardMaterial color="#37474f" />
      </mesh>
      <mesh position={[0.04, 0.3, 0]}>
        <boxGeometry args={[0.06, 0.3, 0.06]} />
        <meshStandardMaterial color="#37474f" />
      </mesh>
    </group>
  );
}

// 数据流粒子
function DataFlowParticle({ start, end, color, speed = 1 }: { start: THREE.Vector3; end: THREE.Vector3; color: string; speed?: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(Math.random());
  const mid = useMemo(() => {
    const m = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    m.y += 3;
    return m;
  }, [start, end]);

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    progressRef.current += delta * speed * 0.15;
    if (progressRef.current > 1) progressRef.current = 0;
    const t = progressRef.current;
    const inv = 1 - t;
    meshRef.current.position.set(
      inv * inv * start.x + 2 * inv * t * mid.x + t * t * end.x,
      inv * inv * start.y + 2 * inv * t * mid.y + t * t * end.y,
      inv * inv * start.z + 2 * inv * t * mid.z + t * t * end.z,
    );
    meshRef.current.scale.setScalar(0.6 + Math.sin(t * Math.PI) * 0.4);
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[0.06, 6, 6]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} transparent opacity={0.9} />
    </mesh>
  );
}

// 数据流连线 + 粒子动画
function DataFlowLines({ agents }: { agents: AgentInfo[] }) {
  const activeAgents = agents.filter(a => a.status === 'active').slice(0, 6);

  const buildingPositions: [number, number, number][] = [
    [-8, 4, -4],  // 门诊楼
    [8, 5, -4],   // 住院楼
    [-8, 3.5, 5], // 急诊楼
    [8, 4, 5],    // 医技楼
  ];

  const flows = useMemo(() => {
    return activeAgents.map((agent, i) => {
      const agentPos = new THREE.Vector3((i % 3 - 1) * 4, 10 + Math.sin(i) * 0.5, Math.floor(i / 3) * 3 - 1.5);
      const buildingIdx = i % buildingPositions.length;
      const bPos = buildingPositions[buildingIdx];
      const buildingPos = new THREE.Vector3(bPos[0], bPos[1], bPos[2]);
      const color = agent.agent_type === 'coordinator' ? COLORS.coordinator :
                    agent.agent_type === 'patient' ? COLORS.patient : COLORS.professional;
      return { agentPos, buildingPos, color, speed: 0.8 + (i % 3) * 0.3 };
    });
  }, [activeAgents.length]);

  return (
    <>
      {flows.map((flow, i) => (
        <group key={i}>
          <DataFlowParticle start={flow.agentPos} end={flow.buildingPos} color={flow.color} speed={flow.speed} />
          <DataFlowParticle start={flow.agentPos} end={flow.buildingPos} color={flow.color} speed={flow.speed * 0.7} />
          <DataFlowParticle start={flow.buildingPos} end={flow.agentPos} color={flow.color} speed={flow.speed * 0.6} />
        </group>
      ))}
    </>
  );
}

// 场景
function Scene({ agents, onAgentClick }: { agents: AgentInfo[]; onAgentClick: (a: AgentInfo) => void; onDepartmentClick?: (d: Department) => void }) {
  const activeAgents = agents.filter(a => a.status === 'active');
  const { scene } = useThree();

  useEffect(() => {
    scene.fog = new THREE.FogExp2('#1a2233', 0.012);
  }, [scene]);
  
  return (
    <>
      {/* 改进光照 */}
      <ambientLight intensity={0.35} />
      <hemisphereLight args={['#b1e1ff', '#385e3c', 0.5]} />
      <directionalLight position={[15, 20, 10]} intensity={0.7} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <directionalLight position={[-10, 8, -5]} intensity={0.2} color="#ffd4a0" />
      
      {/* 建筑入口附近的暖色点光源 */}
      <pointLight position={[-8, 2, -1]} intensity={0.4} distance={8} color="#fff3e0" />
      <pointLight position={[8, 2, -1]} intensity={0.4} distance={8} color="#fff3e0" />
      <pointLight position={[-8, 2, 7.5]} intensity={0.5} distance={8} color="#ffcdd2" />
      <pointLight position={[8, 2, 7.5]} intensity={0.4} distance={8} color="#e1bee7" />
      
      <Stars radius={80} depth={40} count={1500} factor={4} saturation={0} fade speed={1} />
      
      <HospitalBuilding />
      
      {/* 行走的人物 */}
      {/* 医生 - 白色衣服 */}
      <WalkingPerson path={[[-8, 0, -1], [-3, 0, -1], [0, 0, 0], [3, 0, -1], [8, 0, -1]]} speed={0.4} color="#ffffff" />
      <WalkingPerson path={[[8, 0, -1], [3, 0, 0], [0, 0, 1], [-3, 0, 0], [-8, 0, -1]]} speed={0.35} color="#ffffff" />
      {/* 护士 - 浅蓝色 */}
      <WalkingPerson path={[[-8, 0, 2], [-4, 0, 2], [0, 0, 2], [4, 0, 2], [8, 0, 2]]} speed={0.5} color="#90caf9" />
      <WalkingPerson path={[[-5, 0, 5], [-5, 0, 0], [-5, 0, -4]]} speed={0.3} color="#90caf9" />
      {/* 患者 - 蓝绿色病号服 */}
      <WalkingPerson path={[[0, 0, 10], [0, 0, 5], [0, 0, 0], [-4, 0, -1], [-8, 0, -1]]} speed={0.25} color="#80cbc4" headColor="#ffe0b2" />
      <WalkingPerson path={[[0, 0, 10], [0, 0, 5], [0, 0, 0], [4, 0, -1], [8, 0, -1]]} speed={0.2} color="#80cbc4" headColor="#ffe0b2" />
      {/* 访客 - 深色 */}
      <WalkingPerson path={[[0, 0, 10], [0, 0, 6], [2, 0, 4], [2, 0, 0]]} speed={0.3} color="#5d4037" headColor="#ffcc88" />
      
      {activeAgents.slice(0, 6).map((agent, i) => (
        <AgentNode key={agent.agent_id} agent={agent} position={[(i % 3 - 1) * 4, 10 + Math.sin(i) * 0.5, Math.floor(i / 3) * 3 - 1.5]} onClick={() => onAgentClick(agent)} />
      ))}
      
      <DataFlowLines agents={agents} />
      
      <Sparkles count={80} scale={18} size={2} speed={0.3} opacity={0.25} color="#1890ff" />
      
      <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={35} blur={2} far={8} />
      
      <OrbitControls enablePan enableZoom enableRotate minDistance={8} maxDistance={60} maxPolarAngle={Math.PI / 2.1} />
    </>
  );
}

function Loader() {
  return <Html center><Spin size="large" /><div style={{ marginTop: 16, color: '#fff' }}>加载3D场景中...</div></Html>;
}

export default function Hospital3D() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentInfo | null>(null);
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [leftPanelVisible, setLeftPanelVisible] = useState(false);
  const [hierarchyPanelVisible, setHierarchyPanelVisible] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingPhase, setLoadingPhase] = useState(0);
  const [loadingVisible, setLoadingVisible] = useState(true);

  // 加载提示文字循环
  const loadingMessages = [
    "正在初始化3D场景...",
    "正在加载智能体数据...",
    "正在构建医院模型...",
    "正在加载组织架构...",
    "正在准备就绪..."
  ];
  
  // 响应式断点
  const isMobile = useMediaQuery({ query: '(max-width: 768px)' } as MediaQueryAllQueryable);
  const isTablet = useMediaQuery({ query: '(max-width: 1200px)' } as MediaQueryAllQueryable);
  const isLargeScreen = useMediaQuery({ query: '(min-width: 1600px)' } as MediaQueryAllQueryable);

  // 响应式样式计算
  const getHeaderHeight = () => isMobile ? 50 : 70;
  const getPanelWidth = () => isMobile ? '85vw' : (isTablet ? 220 : 280);
  const getTriggerSize = () => isMobile ? 36 : 44;



  useEffect(() => {
    const timer = setInterval(() => {
      setLoadingProgress(prev => {
        if (!loading && prev < 100) return 100;
        if (prev >= 90) return Math.min(prev + 0.5, loading ? 95 : 100);
        if (prev >= 70) return prev + 1;
        return prev + 2;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    if (!loading && loadingProgress >= 100) {
      const timer = setTimeout(() => setLoadingVisible(false), 800);
      return () => clearTimeout(timer);
    }
  }, [loading, loadingProgress]);

  useEffect(() => {
    const timer = setInterval(() => {
      setLoadingPhase(prev => (prev + 1) % loadingMessages.length);
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const agentRes = await agentAPI.list();
      // 修复: 支持多种API响应格式 {data: {list: []}} 或 {data: []} 或直接 []
      let agentList: AgentInfo[] = [];
      if (agentRes && typeof agentRes === 'object') {
        const res = agentRes as any;
        if (res.data?.list && Array.isArray(res.data.list)) {
          agentList = res.data.list;
        } else if (res.data && Array.isArray(res.data)) {
          agentList = res.data;
        } else if (Array.isArray(res)) {
          agentList = res;
        }
      }
      setAgents(agentList);
      setStats({
        total_agents: agentList.length,
        active_agents: agentList.filter(a => a.status === 'active').length,
        total_skills: 28,
        total_patients: 156,
      });
    } catch {
      setAgents([
        { agent_id: 'agent_coordinator_001', name: '总协调Agent', agent_type: 'coordinator', status: 'active' },
        { agent_id: 'agent_dept_001', name: '科室协调Agent', agent_type: 'coordinator', status: 'active' },
        { agent_id: 'agent_patient_001', name: '患者服务Agent', agent_type: 'patient', status: 'active' },
        { agent_id: 'agent_neuro_001', name: '神经内科Agent', agent_type: 'professional', status: 'active' },
        { agent_id: 'agent_cardio_001', name: '心内科Agent', agent_type: 'professional', status: 'active' },
      ]);
      setStats({ total_agents: 5, active_agents: 5, total_skills: 28, total_patients: 156 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ width: '100%', height: '100vh', background: '#001529', position: 'relative' }}>
      {/* 顶部统计 - 全面响应式优化 */}
      <div style={{ 
        position: 'absolute', 
        top: 0, 
        left: 0, 
        right: 0, 
        zIndex: 100, 
        background: 'linear-gradient(180deg, rgba(0,21,41,0.95) 0%, rgba(0,21,41,0.7) 100%)', 
        padding: isMobile ? '6px 10px' : '10px 20px', 
        color: '#fff',
        backdropFilter: 'blur(10px)',
        borderBottom: '1px solid rgba(24,144,255,0.3)'
      }}>
        <Row gutter={isMobile ? 8 : 16} align="middle">
          <Col xs={20} sm={20} md={12} lg={8} xl={6}>
            <Title level={isMobile ? 5 : 4} style={{ margin: 0, color: '#fff', fontSize: isMobile ? 15 : 18, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {isMobile ? '🏥 智能体医院' : '🏥 医院多智能体元宇宙 - 3D可视化'}
            </Title>
          </Col>
          <Col xs={4} sm={4} md={0} lg={0}>
            <Button 
              type="text" 
              icon={mobileMenuOpen ? <CloseCircleOutlined /> : <TeamOutlined />} 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              style={{ color: '#fff', fontSize: 18 }}
            />
          </Col>
          {/* 手机端：折叠为下拉菜单 */}
          {isMobile && mobileMenuOpen && (
            <Col xs={24} style={{ marginTop: 8, padding: '8px 0', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
              <Row gutter={8}>
                <Col span={8}>
                  <div style={{ background: 'rgba(24,144,255,0.3)', padding: '8px', borderRadius: 8, textAlign: 'center' }}>
                    <RobotOutlined style={{ fontSize: 16 }} /><br/>
                    <span style={{ fontSize: 12 }}>{stats?.total_agents || 0}</span>
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ background: 'rgba(82,196,26,0.3)', padding: '8px', borderRadius: 8, textAlign: 'center' }}>
                    <CheckCircleOutlined style={{ fontSize: 16, color: '#52c41a' }} /><br/>
                    <span style={{ fontSize: 12 }}>{stats?.active_agents || 0}</span>
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ background: 'rgba(250,173,20,0.3)', padding: '8px', borderRadius: 8, textAlign: 'center' }}>
                    <UserOutlined style={{ fontSize: 16, color: '#faad14' }} /><br/>
                    <span style={{ fontSize: 12 }}>{stats?.total_patients || 0}</span>
                  </div>
                </Col>
              </Row>
              <Row gutter={8} style={{ marginTop: 8 }}>
                <Col span={12}>
                  <Button block icon={<TeamOutlined />} onClick={() => navigate('/login')} style={{ background: '#1890ff', color: '#fff', border: 'none' }}>员工入口</Button>
                </Col>
                <Col span={12}>
                  <Button block icon={<LoginOutlined />} onClick={() => navigate('/patient-login')} style={{ background: '#52c41a', color: '#fff', border: 'none' }}>患者入口</Button>
                </Col>
              </Row>
            </Col>
          )}
          {!isMobile && (
            <Col xs={0} sm={0} md={6} lg={10} xl={12}>
              <Row gutter={16}>
                <Col><Statistic title={<span style={{ color: 'rgba(255,255,255,0.7)' }}>Agent</span>} value={stats?.total_agents || 0} valueStyle={{ color: '#1890ff', fontSize: 20 }} prefix={<RobotOutlined />} /></Col>
                <Col><Statistic title={<span style={{ color: 'rgba(255,255,255,0.7)' }}>在线</span>} value={stats?.active_agents || 0} valueStyle={{ color: '#52c41a', fontSize: 20 }} prefix={<CheckCircleOutlined />} /></Col>
                <Col><Statistic title={<span style={{ color: 'rgba(255,255,255,0.7)' }}>患者</span>} value={stats?.total_patients || 0} valueStyle={{ color: '#52c41a', fontSize: 20 }} prefix={<UserOutlined />} /></Col>
              </Row>
            </Col>
          )}
          <Col xs={24} sm={24} md={6} lg={6} xl={6} style={{ textAlign: isMobile ? 'center' : 'right', marginTop: isMobile ? 8 : 0 }}>
            <Space size={isMobile ? 4 : "middle"} wrap>
              <Button 
                type="primary" 
                size={isMobile ? 'small' : 'middle'}
                icon={<TeamOutlined />} 
                onClick={() => navigate('/admin')}
                style={{ background: '#722ed1', borderColor: '#722ed1' }}
              >
                {isMobile ? '管理' : '管理平台'}
              </Button>
              <Button 
                type="primary" 
                size={isMobile ? 'small' : 'middle'}
                icon={<TeamOutlined />} 
                onClick={() => navigate('/login')}
                style={{ background: '#1890ff', borderColor: '#1890ff' }}
              >
                {isMobile ? '员工' : '员工入口'}
              </Button>
              <Button 
                type="primary" 
                size={isMobile ? 'small' : 'middle'}
                icon={<LoginOutlined />} 
                onClick={() => navigate('/patient-login')}
                style={{ background: '#52c41a', borderColor: '#52c41a' }}
              >
                {isMobile ? '患者' : '患者入口'}
              </Button>
            </Space>
          </Col>
        </Row>
      </div>

      {/* 3D画布 */}
      <Canvas shadows camera={{ position: [18, 14, 18], fov: 45 }}>
        <Suspense fallback={<Loader />}>
          {stats && <Scene agents={agents} onAgentClick={setSelectedAgent} onDepartmentClick={setSelectedDept} />}
        </Suspense>
      </Canvas>

      {/* 左侧面板 - 手机端全屏遮罩+PC端悬停 */}
      <div 
        style={{ 
          position: 'absolute', 
          left: isMobile ? 0 : 12, 
          top: isMobile ? getHeaderHeight() + 8 : 100, 
          width: isMobile ? '100%' : (isTablet ? 200 : 240), 
          zIndex: isMobile ? 200 : 100,
          opacity: leftPanelVisible ? 1 : 0,
          pointerEvents: leftPanelVisible ? 'auto' : 'none',
          transition: 'opacity 0.3s ease'
        }}
        onMouseEnter={() => !isMobile && !leftPanelVisible && setLeftPanelVisible(true)}
        onMouseLeave={() => !isMobile && setLeftPanelVisible(false)}
      >
        {/* 手机端遮罩背景 */}
        {isMobile && leftPanelVisible && (
          <div 
            style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)' }}
            onClick={() => setLeftPanelVisible(false)}
          />
        )}
        <div style={{ 
          position: isMobile ? 'fixed' : 'relative', 
          left: isMobile ? 16 : 0, 
          top: isMobile ? getHeaderHeight() + 60 : 0,
          maxHeight: isMobile ? '70vh' : 'auto',
          overflow: 'auto',
          background: isMobile ? '#fff' : undefined,
          borderRadius: isMobile ? 12 : undefined,
          boxShadow: isMobile ? '0 8px 32px rgba(0,0,0,0.3)' : undefined
        }}>
        <Card size="small" title={<Space><RobotOutlined /><span>Agent节点</span><Badge count={agents.length} style={{ backgroundColor: '#1890ff' }} /></Space>} extra={<Button type="link" size="small" icon={<ReloadOutlined />} onClick={fetchData} />}>
          <List size="small" dataSource={agents.slice(0, 6)} renderItem={(agent) => (
            <List.Item style={{ cursor: 'pointer', padding: '6px' }} onClick={() => setSelectedAgent(agent)}>
              <Space><Badge status={agent.status === 'active' ? 'success' : 'default'} /><Tag color={agent.agent_type === 'coordinator' ? 'purple' : agent.agent_type === 'patient' ? 'green' : 'blue'} style={{ margin: 0 }}>{agent.agent_type === 'coordinator' ? '协调' : agent.agent_type === 'patient' ? '患者' : '专业'}</Tag><span style={{ fontSize: 12 }}>{agent.name.slice(0, 8)}</span></Space>
            </List.Item>
          )} />
        </Card>
        <Card size="small" title={<Space><MedicineBoxOutlined /><span>科室分布</span></Space>} style={{ marginTop: 8 }}>
          <List size="small" dataSource={DEPARTMENTS} renderItem={(dept) => (
            <List.Item style={{ padding: '4px 6px' }}>
              <Space><div style={{ width: 8, height: 8, borderRadius: '50%', background: dept.color }} /><span style={{ fontSize: 12 }}>{dept.name}</span></Space>
            </List.Item>
          )} />
        </Card>
        </div>
      </div>

      {/* 手机端：左侧面板按钮 */}
      {isMobile && (
        <div style={{ position: 'absolute', left: 8, top: getHeaderHeight() + 10, zIndex: 99 }}>
          <Button 
            type="primary" 
            shape="circle" 
            icon={<RobotOutlined />} 
            size="large"
            onClick={() => setLeftPanelVisible(!leftPanelVisible)}
            style={{ boxShadow: '0 4px 12px rgba(24,144,255,0.5)' }}
          />
        </div>
      )}

      {/* PC端：左侧面板触发器 */}
      {!isMobile && !leftPanelVisible && (
        <div 
          style={{ position: 'absolute', left: 0, top: 100, zIndex: 99, cursor: 'pointer' }}
          onMouseEnter={() => !leftPanelVisible && setLeftPanelVisible(true)}
        >
          <div style={{ width: 20, height: 56, background: 'rgba(255,255,255,0.9)', borderRadius: '0 8px 8px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, boxShadow: '2px 0 8px rgba(0,0,0,0.2)', border: '1px solid rgba(24,144,255,0.3)', borderLeft: 'none' }}>
            <div style={{ width: 10, height: 2, background: '#1890ff', borderRadius: 1 }} />
            <div style={{ width: 10, height: 2, background: '#1890ff', borderRadius: 1 }} />
            <div style={{ width: 10, height: 2, background: '#1890ff', borderRadius: 1 }} />
          </div>
        </div>
      )}

      {/* 层级面板 - 手机端底部弹出+PC端悬停 */}
      <div 
        style={{ 
          position: 'absolute', 
          right: isMobile ? 0 : 12, 
          top: isMobile ? 'auto' : 100, 
          bottom: isMobile ? 0 : 'auto',
          left: isMobile ? 0 : 'auto',
          width: isMobile ? '100%' : (isTablet ? 280 : 360), 
          zIndex: isMobile ? 200 : 100,
          opacity: hierarchyPanelVisible ? 1 : 0,
          pointerEvents: hierarchyPanelVisible ? 'auto' : 'none',
          transition: 'opacity 0.3s ease'
        }}
        onMouseEnter={() => !isMobile && !hierarchyPanelVisible && setHierarchyPanelVisible(true)}
        onMouseLeave={() => !isMobile && setHierarchyPanelVisible(false)}
      >
        {/* 手机端遮罩 */}
        {isMobile && hierarchyPanelVisible && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: '40%', background: 'rgba(0,0,0,0.5)' }} onClick={() => setHierarchyPanelVisible(false)} />
        )}
        <div style={{ 
          position: isMobile ? 'fixed' : 'relative', 
          bottom: isMobile ? 0 : 'auto',
          left: isMobile ? 0 : 'auto',
          maxHeight: isMobile ? '55vh' : 'auto',
          overflow: 'auto',
          background: isMobile ? '#fff' : undefined,
          borderRadius: isMobile ? '16px 16px 0 0' : undefined,
          boxShadow: isMobile ? '0 -4px 20px rgba(0,0,0,0.3)' : undefined
        }}>
        <Card 
          size="small" 
          title={
            <Space><NodeIndexOutlined style={{ color: '#1890ff' }} /><span style={{ fontWeight: 'bold' }}>🏗️ 平台层级架构</span></Space>
          }
          style={{ background: 'rgba(255,255,255,0.97)', borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.15)' }}
        >
          {/* 组织架构图 - 主图，放大展示真实数据 */}
          <div style={{ 
            padding: 16, 
            background: '#fff',
            borderRadius: 12,
            border: '2px solid #1890ff',
            marginBottom: 12
          }}>
            <div style={{ fontWeight: 'bold', fontSize: 14, color: '#1890ff', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CrownOutlined /> 🏢 医院组织架构图 (实时数据)
            </div>
            
            {/* 第一层: 院长 + 全院协调 */}
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'linear-gradient(135deg, #fa709a, #fee140)', color: '#fff', padding: '8px 20px', borderRadius: 20, boxShadow: '0 4px 12px rgba(250,112,154,0.4)' }}>
                <CrownOutlined /> <span style={{ fontWeight: 'bold', fontSize: 14 }}>院长Agent</span>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'linear-gradient(135deg, #667eea, #764ba2)', color: '#fff', padding: '6px 14px', borderRadius: 16, marginLeft: 8, boxShadow: '0 4px 12px rgba(102,126,234,0.4)' }}>
                <ThunderboltOutlined /> <span style={{ fontWeight: 'bold', fontSize: 12 }}>全院协调</span>
              </div>
              <div style={{ fontSize: 10, color: '#999', marginTop: 4 }}>类型: 1类 | 实例: 1个</div>
            </div>
            
            {/* 连接线 */}
            <div style={{ textAlign: 'center', color: '#d9d9d9', margin: '4px 0' }}>▼</div>
            
            {/* 第二层: 部门主任 */}
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
                {[
                  { name: '医务部主任', color: '#1890ff' },
                  { name: '护理部主任', color: '#13c2c2' },
                  { name: '门急诊主任', color: '#52c41a' },
                  { name: '住院部主任', color: '#faad14' },
                  { name: '急诊协同', color: '#ff4d4f' },
                ].map((dept, i) => (
                  <div key={i} style={{ background: dept.color, color: '#fff', padding: '4px 10px', borderRadius: 12, fontSize: 10, whiteSpace: 'nowrap' }}>
                    {dept.name}
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 10, color: '#999', marginTop: 4 }}>类型: 1类 | 实例: 5个</div>
            </div>
            
            <div style={{ textAlign: 'center', color: '#d9d9d9', margin: '4px 0' }}>▼</div>
            
            {/* 第三层: 专业Agent */}
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
                {[
                  { name: '神经内科', color: '#1890ff' },
                  { name: '心内科', color: '#ff4d4f' },
                  { name: '骨科', color: '#52c41a' },
                  { name: '儿科', color: '#faad14' },
                  { name: '产科', color: '#eb2f96' },
                  { name: '检验科', color: '#722ed1' },
                  { name: '影像科', color: '#13c2c2' },
                  { name: '药剂科', color: '#fa8c16' },
                ].map((dept, i) => (
                  <div key={i} style={{ background: `${dept.color}20`, color: dept.color, border: `1px solid ${dept.color}`, padding: '2px 8px', borderRadius: 8, fontSize: 9 }}>
                    {dept.name}
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 10, color: '#999', marginTop: 4 }}>类型: 7类 | 实例: {agents.filter(a => a.agent_type === 'professional').length}个</div>
            </div>
            
            <div style={{ textAlign: 'center', color: '#d9d9d9', margin: '4px 0' }}>▼</div>
            
            {/* 第四层: 患者服务 */}
            <div style={{ textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                <div style={{ background: '#52c41a', color: '#fff', padding: '4px 12px', borderRadius: 12, fontSize: 10 }}>患者服务</div>
                <div style={{ background: '#52c41a', color: '#fff', padding: '4px 12px', borderRadius: 12, fontSize: 10 }}>智能分诊</div>
                <div style={{ background: '#52c41a', color: '#fff', padding: '4px 12px', borderRadius: 12, fontSize: 10 }}>健康咨询</div>
              </div>
              <div style={{ fontSize: 10, color: '#999', marginTop: 4 }}>类型: 1类 | 实例: 1个</div>
            </div>
            
            {/* 统计 */}
            <div style={{ marginTop: 12, padding: '8px 12px', background: '#f5f5f5', borderRadius: 8, display: 'flex', justifyContent: 'space-around', fontSize: 11 }}>
              <span>总数: <strong style={{ color: '#1890ff' }}>{agents.length}</strong></span>
              <span>在线: <strong style={{ color: '#52c41a' }}>{agents.filter(a => a.status === 'active').length}</strong></span>
              <span>离线: <strong style={{ color: '#999' }}>{agents.filter(a => a.status !== 'active').length}</strong></span>
            </div>
          </div>
        </Card>
        </div>
      </div>

      {/* 手机端：层级面板按钮 */}
      {isMobile && (
        <div style={{ position: 'absolute', right: 8, top: getHeaderHeight() + 10, zIndex: 99 }}>
          <Button 
            type="primary" 
            shape="circle" 
            icon={<NodeIndexOutlined />} 
            size="large"
            onClick={() => setHierarchyPanelVisible(!hierarchyPanelVisible)}
            style={{ boxShadow: '0 4px 12px rgba(24,144,255,0.5)', background: '#722ed1' }}
          />
        </div>
      )}

      {/* PC端：层级面板触发器 */}
      {!isMobile && !hierarchyPanelVisible && (
        <div 
          style={{ position: 'absolute', right: 0, top: 100, zIndex: 99, cursor: 'pointer' }}
          onMouseEnter={() => !hierarchyPanelVisible && setHierarchyPanelVisible(true)}
        >
          <div style={{ width: 20, height: 56, background: 'rgba(255,255,255,0.9)', borderRadius: '8px 0 0 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, boxShadow: '-2px 0 8px rgba(0,0,0,0.2)', border: '1px solid rgba(24,144,255,0.3)', borderRight: 'none' }}>
            <NodeIndexOutlined style={{ color: '#1890ff', fontSize: 12 }} />
          </div>
        </div>
      )}

      {/* 右侧详情 - 响应式 */}
      {selectedAgent && (
        <div style={{ 
          position: 'absolute', 
          right: isMobile ? 4 : (hierarchyPanelVisible ? (isTablet ? 240 : 340) : 12), 
          top: isMobile ? 130 : 100, 
          width: isMobile ? 160 : 260, 
          zIndex: 100, 
          transition: 'right 0.3s ease' 
        }}>
          <Card size="small" title={selectedAgent.name} extra={<Button type="text" size="small" icon={<CloseCircleOutlined />} onClick={() => setSelectedAgent(null)} />}>
            <p><strong>类型:</strong> {selectedAgent.agent_type}</p>
            <p><strong>状态:</strong> {selectedAgent.status === 'active' ? '🟢 在线' : '🔴 离线'}</p>
          </Card>
        </div>
      )}

      {/* 底部图例 - 响应式 */}
      <div style={{ 
        position: 'absolute', 
        bottom: isMobile ? 8 : 12, 
        left: '50%', 
        transform: 'translateX(-50%)', 
        zIndex: 100, 
        background: 'rgba(0,0,0,0.7)', 
        padding: isMobile ? '6px 12px' : '8px 20px', 
        borderRadius: 8, 
        display: 'flex', 
        gap: isMobile ? 10 : 20,
        flexWrap: 'wrap',
        justifyContent: 'center',
        maxWidth: isMobile ? '95%' : 'auto'
      }}>
        <Space>
          {[{ color: COLORS.coordinator, label: '协调' }, { color: COLORS.professional, label: '专业' }, { color: COLORS.patient, label: '患者' }, { color: COLORS.offline, label: '离线' }].map(item => (
            <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: item.color }} />
              <span style={{ color: '#fff', fontSize: 11 }}>{item.label}</span>
            </div>
          ))}
        </Space>
      </div>

      {loadingVisible && (
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          zIndex: 300,
          background: 'linear-gradient(135deg, #0a0e27 0%, #1a1a3e 30%, #0d1f3c 60%, #0a0e27 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: loadingProgress >= 100 ? 0 : 1,
          transition: 'opacity 0.8s ease-out',
          pointerEvents: loadingProgress >= 100 ? 'none' : 'auto',
        }}>
          {/* 背景粒子 */}
          <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', opacity: 0.3 }}>
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i} style={{
                position: 'absolute',
                width: 2 + (i % 3) * 2,
                height: 2 + (i % 3) * 2,
                borderRadius: '50%',
                background: ['#1890ff', '#52c41a', '#722ed1', '#ff4d4f'][i % 4],
                left: `${(i * 5.3) % 100}%`,
                top: `${(i * 7.1) % 100}%`,
                animation: `loadingFloat ${3 + (i % 3)}s ease-in-out infinite`,
                animationDelay: `${i * 0.2}s`,
              }} />
            ))}
          </div>

          {/* 红十字标识 */}
          <div style={{ position: 'relative', marginBottom: 32 }}>
            <div style={{
              width: 80, height: 80,
              position: 'relative',
              animation: 'loadingPulse 2s ease-in-out infinite',
            }}>
              <div style={{
                position: 'absolute', left: '50%', top: '10%', transform: 'translateX(-50%)',
                width: 20, height: '80%',
                background: 'linear-gradient(180deg, #ff4d4f, #ff1744)',
                borderRadius: 4,
                boxShadow: '0 0 20px rgba(255,77,79,0.6), 0 0 40px rgba(255,77,79,0.3)',
              }} />
              <div style={{
                position: 'absolute', top: '50%', left: '10%', transform: 'translateY(-50%)',
                width: '80%', height: 20,
                background: 'linear-gradient(90deg, #ff4d4f, #ff1744)',
                borderRadius: 4,
                boxShadow: '0 0 20px rgba(255,77,79,0.6), 0 0 40px rgba(255,77,79,0.3)',
              }} />
            </div>
            <div style={{
              position: 'absolute', top: -10, left: -10, right: -10, bottom: -10,
              borderRadius: '50%',
              border: '2px solid rgba(255,77,79,0.2)',
              animation: 'loadingRing 2s ease-in-out infinite',
            }} />
          </div>

          {/* 医院名称 */}
          <div style={{
            fontSize: isMobile ? 20 : 28,
            fontWeight: 'bold',
            color: '#fff',
            letterSpacing: 4,
            marginBottom: 8,
            textShadow: '0 0 20px rgba(24,144,255,0.5)',
          }}>
            四川仁爱智能体医院
          </div>
          <div style={{
            fontSize: isMobile ? 10 : 13,
            color: 'rgba(255,255,255,0.5)',
            letterSpacing: 2,
            marginBottom: 40,
          }}>
            SICHUAN RENAI AI AGENT HOSPITAL
          </div>

          {/* 进度条 */}
          <div style={{
            width: isMobile ? '80%' : 360,
            height: 6,
            background: 'rgba(255,255,255,0.1)',
            borderRadius: 3,
            overflow: 'hidden',
            marginBottom: 16,
          }}>
            <div style={{
              width: `${loadingProgress}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #1890ff, #52c41a, #1890ff)',
              backgroundSize: '200% 100%',
              animation: 'loadingGradient 2s linear infinite',
              borderRadius: 3,
              transition: 'width 0.3s ease-out',
              boxShadow: '0 0 10px rgba(24,144,255,0.5)',
            }} />
          </div>

          {/* 进度百分比 */}
          <div style={{
            fontSize: 14,
            color: 'rgba(255,255,255,0.8)',
            marginBottom: 12,
            fontFamily: 'monospace',
          }}>
            {Math.floor(loadingProgress)}%
          </div>

          {/* 加载提示 */}
          <div style={{
            fontSize: isMobile ? 12 : 14,
            color: 'rgba(255,255,255,0.5)',
            animation: 'loadingFadeText 2.5s ease-in-out infinite',
          }}>
            {loadingMessages[loadingPhase]}
          </div>
        </div>
      )}
    </div>
  );
}
