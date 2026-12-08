import {apiClient} from './client';
import {BranchOption, CategoryOption} from '../types/api';

export async function listCategories(): Promise<{
  success: boolean;
  data: CategoryOption[];
}> {
  const {data} = await apiClient.get<{
    success: boolean;
    data: CategoryOption[];
  }>('/catalogos/categorias');
  return data;
}

export async function listBranches(): Promise<{
  success: boolean;
  data: BranchOption[];
}> {
  const {data} = await apiClient.get<{
    success: boolean;
    data: BranchOption[];
  }>('/catalogos/sucursales');
  return data;
}
