import {apiClient} from './client';
import {
  PaginatedResponse,
  Provider,
  ProviderCreateData,
  ProviderCreatePayload,
} from '../types/api';

export interface ListProvidersParams {
  page?: number;
  limit?: number;
}

export async function listProviders(
  params: ListProvidersParams = {},
): Promise<PaginatedResponse<Provider>> {
  const {data} = await apiClient.get<PaginatedResponse<Provider>>(
    '/proveedores',
    {params},
  );
  return data;
}

export async function createProvider(
  payload: ProviderCreatePayload,
): Promise<{
  success: boolean;
  message: string;
  data: ProviderCreateData;
}> {
  const {data} = await apiClient.post<{
    success: boolean;
    message: string;
    data: ProviderCreateData;
  }>('/proveedores', payload);
  return data;
}
