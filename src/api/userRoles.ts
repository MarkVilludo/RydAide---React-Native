import { api } from './client';
import type { ApiSuccess, UserRole } from './types';

export interface UserRolesData {
  roles: UserRole[];
  active_role: UserRole;
}

export async function fetchUserRoles(): Promise<UserRolesData> {
  const { data } = await api.get<ApiSuccess<UserRolesData>>('/user/roles');
  return data.data;
}

export async function switchRole(role: UserRole): Promise<{ active_role: UserRole }> {
  const { data } = await api.post<ApiSuccess<{ active_role: UserRole }>>('/user/roles/switch', { role });
  return data.data;
}

export async function addRole(role: UserRole): Promise<UserRolesData> {
  const { data } = await api.post<ApiSuccess<UserRolesData>>('/user/roles/add', { role });
  return data.data;
}
