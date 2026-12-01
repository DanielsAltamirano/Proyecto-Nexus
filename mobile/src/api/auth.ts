import {apiClient} from './client';
import {HealthResponse, LoginResponse, MeResponse} from '../types/api';

export async function healthRequest(): Promise<HealthResponse> {
  const {data} = await apiClient.get<HealthResponse>('/health');
  return data;
}

export async function loginRequest(
  email: string,
  password: string,
): Promise<LoginResponse> {
  const {data} = await apiClient.post<LoginResponse>('/auth/login', {
    email,
    password,
  });
  return data;
}

export async function meRequest(): Promise<MeResponse> {
  const {data} = await apiClient.get<MeResponse>('/auth/me');
  return data;
}

export async function logoutRequest(): Promise<void> {
  await apiClient.post('/auth/logout');
}
