import {apiClient} from './client';
import {PaginatedResponse, Product} from '../types/api';

export interface ListProductsParams {
  search?: string;
  sku?: string;
  controlled?: boolean;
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
