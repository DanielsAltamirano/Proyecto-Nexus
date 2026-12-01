import AsyncStorage from '@react-native-async-storage/async-storage';
import {DEFAULT_API_BASE_URL} from '../config/env';

const TOKEN_KEY = '@nexus_jwt_token';
const API_URL_KEY = '@nexus_api_base_url';

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function getApiBaseUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(API_URL_KEY);
  return saved && saved.trim().length > 0 ? saved.trim() : DEFAULT_API_BASE_URL;
}

export async function setApiBaseUrl(url: string): Promise<string> {
  const normalized = url.trim().replace(/\/+$/, '');
  await AsyncStorage.setItem(API_URL_KEY, normalized);
  return normalized;
}

export async function clearSession(): Promise<void> {
  await clearToken();
}
