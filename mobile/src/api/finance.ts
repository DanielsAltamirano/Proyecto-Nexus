import {apiClient} from './client';
import {
  ExpenseCreateData,
  ExpenseCreatePayload,
  FinanceReport,
  OperationalExpense,
  PaginatedResponse,
} from '../types/api';

export interface FinancePeriodParams {
  mes?: number;
  anio?: number;
}

export interface ListExpensesParams extends FinancePeriodParams {
  page?: number;
  per_page?: number;
}

export async function getFinanceReport(
  params: FinancePeriodParams = {},
): Promise<FinanceReport> {
  const {data} = await apiClient.get<FinanceReport>('/finanzas/reporte', {
    params,
  });
  return data;
}

export async function listExpenses(
  params: ListExpensesParams = {},
): Promise<PaginatedResponse<OperationalExpense>> {
  const {data} = await apiClient.get<PaginatedResponse<OperationalExpense>>(
    '/finanzas/gastos',
    {params},
  );
  return data;
}

export async function createExpense(
  payload: ExpenseCreatePayload,
): Promise<{
  success: boolean;
  message: string;
  data: ExpenseCreateData;
}> {
  const {data} = await apiClient.post<{
    success: boolean;
    message: string;
    data: ExpenseCreateData;
  }>('/finanzas/gastos', payload);
  return data;
}
