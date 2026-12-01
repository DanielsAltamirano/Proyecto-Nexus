import {apiClient} from './client';
import {
  PaginatedResponse,
  SaleCreatePayload,
  SaleCreateResponse,
  SaleRecord,
} from '../types/api';

export interface ListSalesParams {
  fecha_inicio?: string;
  fecha_fin?: string;
  page?: number;
  per_page?: number;
}

export async function createSale(
  payload: SaleCreatePayload,
): Promise<SaleCreateResponse> {
  const {data} = await apiClient.post<SaleCreateResponse>('/ventas', payload);
  return data;
}

export async function listSales(
  params: ListSalesParams = {},
): Promise<PaginatedResponse<SaleRecord>> {
  const {data} = await apiClient.get<PaginatedResponse<SaleRecord>>('/ventas', {
    params,
  });
  return data;
}

export async function getSale(id: number): Promise<{success: boolean; data: unknown}> {
  const {data} = await apiClient.get<{success: boolean; data: unknown}>(
    `/ventas/${id}`,
  );
  return data;
}
