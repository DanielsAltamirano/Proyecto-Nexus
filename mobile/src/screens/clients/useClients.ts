import {useCallback, useEffect, useRef, useState} from 'react';
import {useIsFocused} from '@react-navigation/native';
import {listClients} from '../../api/clients';
import {extractApiError} from '../../api/client';
import {Client, PaginationMeta} from '../../types/api';
import {appendUniqueClients} from './clientForm';

type LoadMode = 'initial' | 'refresh' | 'more';
const PAGE_SIZE = 15;

export function useClients(search: string, enabled: boolean) {
  const isFocused = useIsFocused();
  const [clients, setClients] = useState<Client[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorMode, setErrorMode] = useState<LoadMode | null>(null);
  const requestId = useRef(0);
  const inFlight = useRef<number | null>(null);
  const queryRef = useRef(search.trim());
  const enabledRef = useRef(enabled && isFocused);
  const metaRef = useRef(meta);
  const loadedQuery = useRef<string | null>(null);
  const lastFailure = useRef<{page: number; mode: LoadMode} | null>(null);
  queryRef.current = search.trim();
  enabledRef.current = enabled && isFocused;
  metaRef.current = meta;

  const load = useCallback(async (page: number, mode: LoadMode) => {
    if (!enabledRef.current || (mode === 'more' && inFlight.current !== null)) {
      return;
    }
    const query = queryRef.current;
    const currentRequest = ++requestId.current;
    inFlight.current = currentRequest;
    lastFailure.current = null;
    setError(null);
    setErrorMode(null);
    setLoading(mode === 'initial');
    setRefreshing(mode === 'refresh');
    setLoadingMore(mode === 'more');

    const isCurrent = () =>
      requestId.current === currentRequest &&
      queryRef.current === query &&
      enabledRef.current;

    try {
      const response = await listClients({
        search: query || undefined,
        page,
        per_page: PAGE_SIZE,
      });
      if (!isCurrent()) {
        return;
      }
      if (!response.success) {
        throw new Error(
          'No fue posible consultar los clientes. Intenta nuevamente.',
        );
      }
      setClients(current =>
        mode === 'more'
          ? appendUniqueClients(current, response.data)
          : appendUniqueClients([], response.data),
      );
      setMeta(response.meta);
      metaRef.current = response.meta;
      loadedQuery.current = query;
    } catch (failure) {
      if (isCurrent()) {
        setError(extractApiError(failure));
        setErrorMode(mode);
        lastFailure.current = {page, mode};
      }
    } finally {
      if (isCurrent()) {
        inFlight.current = null;
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    }
  }, []);

  const normalizedSearch = search.trim();
  useEffect(() => {
    // Invalidar inmediatamente respuestas de búsquedas o pestañas anteriores.
    ++requestId.current;
    inFlight.current = null;
    lastFailure.current = null;
    setError(null);
    setErrorMode(null);
    setRefreshing(false);
    setLoadingMore(false);
    if (!enabled || !isFocused) {
      setLoading(false);
      return;
    }
    const queryChanged = loadedQuery.current !== normalizedSearch;
    if (queryChanged) {
      setClients([]);
      setMeta(null);
      metaRef.current = null;
    }
    setLoading(queryChanged);
    const timeout = setTimeout(
      () => {
        load(1, queryChanged ? 'initial' : 'refresh');
      },
      normalizedSearch ? 300 : 0,
    );
    return () => {
      clearTimeout(timeout);
      requestId.current += 1;
      inFlight.current = null;
    };
  }, [normalizedSearch, isFocused, enabled, load]);

  const refresh = useCallback(() => {
    load(1, 'refresh');
  }, [load]);

  const loadMore = useCallback(() => {
    const current = metaRef.current;
    if (
      !current ||
      inFlight.current !== null ||
      loadedQuery.current !== queryRef.current ||
      current.pagina_actual >= current.total_paginas
    ) {
      return;
    }
    load(current.pagina_actual + 1, 'more');
  }, [load]);

  const retry = useCallback(() => {
    const failed = lastFailure.current;
    load(failed?.page ?? 1, failed?.mode ?? 'initial');
  }, [load]);

  return {
    clients,
    meta,
    loading,
    refreshing,
    loadingMore,
    error,
    errorMode,
    refresh,
    retry,
    loadMore,
    hasMore: Boolean(meta && meta.pagina_actual < meta.total_paginas),
  };
}
