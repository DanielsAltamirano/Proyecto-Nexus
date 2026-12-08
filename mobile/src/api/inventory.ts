import {apiClient} from './client';
import {
  PaginatedResponse,
  Product,
  ProductCreateData,
  ProductCreatePayload,
  ProductDeleteData,
  ProductStockUpdateData,
  ProductStockUpdatePayload,
} from '../types/api';

export interface ListProductsParams {
  search?: string;
  sku?: string;
  controlled?: boolean;
  branch_id?: number;
  page?: number;
  per_page?: number;
}

export async function listProducts(
  params: ListProductsParams = {},
): Promise<PaginatedResponse<Product>> {
  const {data} = await apiClient.get<PaginatedResponse<Product>>(
    '/inventario/productos',
    {params},
  );
  return data;
}

export async function getProduct(
  id: number,
): Promise<{success: boolean; data: Product}> {
  const {data} = await apiClient.get<{success: boolean; data: Product}>(
    `/inventario/productos/${id}`,
  );
  return data;
}

export async function createProduct(
  payload: ProductCreatePayload,
): Promise<{success: boolean; message: string; data: ProductCreateData}> {
  const {data} = await apiClient.post<{
    success: boolean;
    message: string;
    data: ProductCreateData;
  }>('/inventario/productos', payload);
  return data;
}

export async function updateProductStock(
  id: number,
  cantidad_agregada: number,
): Promise<{success: boolean; message: string; data: ProductStockUpdateData}> {
  const payload: ProductStockUpdatePayload = {cantidad_agregada};
  const {data} = await apiClient.patch<{
    success: boolean;
    message: string;
    data: ProductStockUpdateData;
  }>(`/inventario/productos/${id}/stock`, payload);
  return data;
}

export async function deleteProduct(
  id: number,
): Promise<{success: boolean; message: string; data: ProductDeleteData}> {
  const {data} = await apiClient.delete<{
    success: boolean;
    message: string;
    data: ProductDeleteData;
  }>(`/inventario/productos/${id}`);
  return data;
}
