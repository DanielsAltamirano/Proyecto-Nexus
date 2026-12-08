import {apiClient} from './client';
import {
  PaginatedResponse,
  StaffUser,
  UserCreateData,
  UserCreatePayload,
} from '../types/api';

export interface ListUsersParams {
  search?: string;
  page?: number;
  per_page?: number;
}

export async function listUsers(
  params: ListUsersParams = {},
): Promise<PaginatedResponse<StaffUser>> {
  const {data} = await apiClient.get<PaginatedResponse<StaffUser>>(
    '/usuarios',
    {params},
  );
  return data;
}

export async function createUser(
  payload: UserCreatePayload,
): Promise<{
  success: boolean;
  message: string;
  data: UserCreateData;
}> {
  const {data} = await apiClient.post<{
    success: boolean;
    message: string;
    data: UserCreateData;
  }>('/usuarios', payload);
  return data;
}
