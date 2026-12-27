import { api } from './api';

export interface WorkspaceLink { id: string; label: string; url: string }
export interface WorkspaceTask { id: string; text: string; done: boolean }
export interface WorkspaceRepo { name: string; branch: string }

export interface Workspace {
  id: string;
  name: string;
  address: string;
  description: string;
  logo: string;
  pinned: boolean;
  panelUrl: string;
  links: WorkspaceLink[];
  repos: WorkspaceRepo[];
  tasks: WorkspaceTask[];
  createdAt: number;
  updatedAt: number;
}

export interface MotdPart { text: string; color?: string; bold?: boolean }

export interface ServerStatus {
  online: boolean;
  reason?: string;
  latency?: number | null;
  version?: string;
  players?: { online: number; max: number; sample: string[] };
  motd?: MotdPart[];
  icon?: string | null;
  checkedAt: number;
}

export interface LogEvent { t: number; type: 'up' | 'down' | 'join' | 'leave' | 'change' | 'dns'; text: string; n?: number }

export interface DomainInfo {
  host: string;
  isIp: boolean;
  zone: string;
  records: { type: string; name: string; value: string }[];
  networks: { ip: string; asn: string; name: string; country: string; reverse: string }[];
  bedrock: { port: number; version: string; online: number; max: number; latency: number } | null;
  website: { host: string; up: boolean; status?: number; ms?: number; title?: string; server?: string } | null;
  certificate: { issuer: string; expires: number; trusted: boolean } | null;
  registration: { registrar: string; created: number | null; expires: number | null } | null;
  checkedAt: number;
}

export interface Note { id: string; title: string; body: string; pinned: boolean; createdAt: number; updatedAt: number }

export const call = <T = any>(action: string, params: Record<string, unknown> = {}) =>
  api<T>('workspace', { method: 'POST', body: { ...params, do: action } });

export const bytes = (n: number) => {
  if (!n) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const v = n / 1024 ** i;
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
};
