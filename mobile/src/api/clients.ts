import {apiClient} from './client';
import {Client, ClientPayload, PaginatedResponse} from '../types/api';

export interface ListClientsParams {
  search?: string;
  page?: number;
  per_page?: number;
}

export async function listClients(
  params: ListClientsParams = {},
): Promise<PaginatedResponse<Client>> {
  const {data} = await apiClient.get<PaginatedResponse<Client>>('/clientes', {
    params,
  });
  return data;
}

export async function getClient(id: number): Promise<{success: boolean; data: Client}> {
  const {data} = await apiClient.get<{success: boolean; data: Client}>(
    `/clientes/${id}`,
  );
  return data;
}

export async function createClient(
  payload: ClientPayload,
): Promise<{success: boolean; message: string; data: Client}> {
  const {data} = await apiClient.post<{
    success: boolean;
    message: string;
    data: Client;
  }>('/clientes', payload);
  return data;
}

export async function updateClient(
  id: number,
  payload: Partial<ClientPayload>,
): Promise<{success: boolean; message: string; data: Client}> {
  const {data} = await apiClient.put<{
    success: boolean;
    message: string;
    data: Client;
  }>(`/clientes/${id}`, payload);
  return data;
}
