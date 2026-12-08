import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { listProducts } from '../../api/inventory';
import { extractApiError } from '../../api/client';
import { PaginationMeta, Product } from '../../types/api';
import {
    InventoryFilter,
    mergeProductPages,
    productListParams,
} from './inventoryHelpers';

type LoadMode = 'initial' | 'refresh' | 'more';

/** Each search owns a generation; older responses can never replace it. */
export function useInventoryCatalog(
    search: string,
    filter: InventoryFilter,
    enabled: boolean,
) {
    const [products, setProducts] = useState<Product[]>([]);
    const [meta, setMeta] = useState<PaginationMeta | null>(null);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pageError, setPageError] = useState<string | null>(null);
    const generation = useRef(0);
    const focused = useRef(false);
    const pending = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const currentQuery = useRef({ search, filter, enabled });
    currentQuery.current = { search, filter, enabled };

    const cancelDebounce = useCallback(() => {
        if (timer.current !== null) {
            clearTimeout(timer.current);
            timer.current = null;
        }
    }, []);

    const load = useCallback(
        async (page: number, mode: LoadMode, query = currentQuery.current) => {
            if (
                !focused.current ||
                !query.enabled ||
                (mode === 'more' && pending.current)
            ) {
                return;
            }
            cancelDebounce();
            const requestId = ++generation.current;
            pending.current = true;
            setLoading(mode === 'initial');
            setRefreshing(mode === 'refresh');
            setLoadingMore(mode === 'more');
            setError(null);
            setPageError(null);
            try {
                const response = await listProducts(
                    productListParams(query.search, query.filter, page),
                );
                if (!focused.current || requestId !== generation.current) {
                    return;
                }
                if (!response.success) {
                    throw new Error(
                        'No se pudo cargar el catálogo de productos.',
                    );
                }
                setProducts(previous =>
                    mode === 'more'
                        ? mergeProductPages(previous, response.data)
                        : response.data,
                );
                setMeta(response.meta);
            } catch (caught: unknown) {
                if (focused.current && requestId === generation.current) {
                    if (mode === 'more') {
                        setPageError(extractApiError(caught));
                    } else {
                        setError(extractApiError(caught));
                    }
                }
            } finally {
                if (focused.current && requestId === generation.current) {
                    pending.current = false;
                    setLoading(false);
                    setRefreshing(false);
                    setLoadingMore(false);
                }
            }
        },
        [cancelDebounce],
    );

    useFocusEffect(
        useCallback(() => {
            focused.current = true;
            ++generation.current;
            pending.current = false;
            setProducts([]);
            setMeta(null);
            setError(null);
            setPageError(null);
            setLoading(enabled);
            setRefreshing(false);
            setLoadingMore(false);
            if (enabled) {
                timer.current = setTimeout(
                    () => {
                        load(1, 'initial', { search, filter, enabled });
                    },
                    search.trim() ? 300 : 0,
                );
            }
            return () => {
                focused.current = false;
                ++generation.current;
                pending.current = false;
                cancelDebounce();
            };
        }, [search, filter, enabled, load, cancelDebounce]),
    );

    const refresh = useCallback(() => {
        load(1, 'refresh');
    }, [load]);
    const retry = useCallback(() => {
        load(1, 'initial');
    }, [load]);
    const loadMore = useCallback(() => {
        if (meta && meta.pagina_actual < meta.total_paginas) {
            load(meta.pagina_actual + 1, 'more');
        }
    }, [meta, load]);

    return {
        products,
        meta,
        loading,
        refreshing,
        loadingMore,
        error,
        pageError,
        refresh,
        retry,
        loadMore,
    };
}
