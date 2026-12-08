import React, {useCallback, useRef, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {extractApiError} from '../../api/client';
import {listSales} from '../../api/sales';
import {colors, radii} from '../../theme/colors';
import {PaginationMeta, SaleRecord} from '../../types/api';
import {SaleDetailModal} from './SaleDetailModal';

type DatePreset = 'all' | 'today' | 'last7' | 'month' | 'custom';

interface DateFilterRange {
  fechaInicio: string;
  fechaFin: string;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_SIZE = 15;

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPresetRange(preset: Exclude<DatePreset, 'custom'>): DateFilterRange {
  if (preset === 'all') {
    return {fechaInicio: '', fechaFin: ''};
  }

  const now = new Date();
  const today = toLocalIsoDate(now);

  if (preset === 'today') {
    return {fechaInicio: today, fechaFin: today};
  }

  if (preset === 'last7') {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return {fechaInicio: toLocalIsoDate(start), fechaFin: today};
  }

  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  return {fechaInicio: toLocalIsoDate(firstOfMonth), fechaFin: today};
}

function formatCurrencyMXN(value: number | string | null | undefined): string {
  const numeric = typeof value === 'string' ? Number(value) : value ?? 0;
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const sign = safe < 0 ? '-' : '';
  const [intPart, decPart] = Math.abs(safe).toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${formattedInt}.${decPart}`;
}

function formatDateShort(value: string | null | undefined): string {
  if (!value) {
    return 'Sin fecha';
  }
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return value;
  }
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

function formatPaymentMethod(method: string | null | undefined): string {
  if (!method) {
    return 'Efectivo';
  }
  const clean = method.trim().toLowerCase();
  if (clean === 'efectivo') {
    return 'Efectivo';
  }
  if (clean === 'tarjeta') {
    return 'Tarjeta';
  }
  if (clean === 'transferencia') {
    return 'Transferencia';
  }
  return method.charAt(0).toUpperCase() + method.slice(1);
}

const PRESET_OPTIONS: Array<{
  key: Exclude<DatePreset, 'custom'>;
  label: string;
}> = [
  {key: 'all', label: 'Todas'},
  {key: 'today', label: 'Hoy'},
  {key: 'last7', label: 'Últimos 7 días'},
  {key: 'month', label: 'Este mes'},
];

export function SalesHistoryScreen() {
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);

  const [activePreset, setActivePreset] = useState<DatePreset>('all');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const appliedFilterRef = useRef<DateFilterRange>({
    fechaInicio: '',
    fechaFin: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedSale, setSelectedSale] = useState<SaleRecord | null>(null);

  const fetchSalesPage = useCallback(
    async (
      page: number,
      filter: DateFilterRange,
      mode: 'initial' | 'refresh' | 'append',
    ) => {
      if (mode === 'initial') {
        setIsLoading(true);
      } else if (mode === 'refresh') {
        setIsRefreshing(true);
      } else {
        setIsLoadingMore(true);
      }

      setErrorMessage(null);

      try {
        const response = await listSales({
          fecha_inicio: filter.fechaInicio || undefined,
          fecha_fin: filter.fechaFin || undefined,
          page,
          per_page: PAGE_SIZE,
        });

        setMeta(response.meta);
        setSales(prev =>
          mode === 'append' ? [...prev, ...response.data] : response.data,
        );
      } catch (error) {
        setErrorMessage(extractApiError(error));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      void fetchSalesPage(1, appliedFilterRef.current, 'initial');
    }, [fetchSalesPage]),
  );

  function handleSelectPreset(preset: Exclude<DatePreset, 'custom'>) {
    const range = getPresetRange(preset);
    setActivePreset(preset);
    setFechaInicio(range.fechaInicio);
    setFechaFin(range.fechaFin);
    appliedFilterRef.current = range;
    void fetchSalesPage(1, range, 'initial');
  }

  function handleApplyCustomFilter() {
    const start = fechaInicio.trim();
    const end = fechaFin.trim();

    if (start && !DATE_REGEX.test(start)) {
      setErrorMessage('La fecha de inicio debe tener formato YYYY-MM-DD.');
      return;
    }

    if (end && !DATE_REGEX.test(end)) {
      setErrorMessage('La fecha de fin debe tener formato YYYY-MM-DD.');
      return;
    }

    if (start && end && start > end) {
      setErrorMessage(
        'La fecha de inicio no puede ser mayor que la fecha de fin.',
      );
      return;
    }

    const range: DateFilterRange = {fechaInicio: start, fechaFin: end};
    setActivePreset(start || end ? 'custom' : 'all');
    appliedFilterRef.current = range;
    void fetchSalesPage(1, range, 'initial');
  }

  function handleClearFilters() {
    handleSelectPreset('all');
  }

  function handleRefresh() {
    void fetchSalesPage(1, appliedFilterRef.current, 'refresh');
  }

  function handleLoadMore() {
    if (!meta || isLoadingMore || isLoading) {
      return;
    }
    if (meta.pagina_actual >= meta.total_paginas) {
      return;
    }
    void fetchSalesPage(
      meta.pagina_actual + 1,
      appliedFilterRef.current,
      'append',
    );
  }

  const hasMorePages = Boolean(meta && meta.pagina_actual < meta.total_paginas);

  function renderSaleItem({item}: {item: SaleRecord}) {
    const isControlled = Boolean(item.cedula_medica);

    return (
      <Pressable
        style={styles.saleCard}
        onPress={() => setSelectedSale(item)}>
        <View style={styles.saleTopRow}>
          <View style={styles.saleFolioGroup}>
            <Text style={styles.saleFolio}>{item.receipt_id}</Text>
            <Text style={styles.saleDate}>
              {formatDateShort(item.created_at)}
            </Text>
          </View>
          <Text style={styles.saleTotal}>
            {formatCurrencyMXN(item.total_price)}
          </Text>
        </View>

        <Text style={styles.productName} numberOfLines={2}>
          {item.product?.name ?? 'Producto general'} · Cant. {item.quantity}
        </Text>

        <View style={styles.saleBottomRow}>
          <View style={styles.badgesRow}>
            <View style={styles.methodBadge}>
              <Text style={styles.methodBadgeText}>
                {formatPaymentMethod(item.payment_method)}
              </Text>
            </View>
            {item.status ? (
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>{item.status}</Text>
              </View>
            ) : null}
            {isControlled ? (
              <View style={styles.controlledBadge}>
                <Text style={styles.controlledBadgeText}>Controlado</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.cashierText} numberOfLines={1}>
            {item.user?.name ?? 'N/A'}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={sales}
        keyExtractor={item => String(item.id)}
        renderItem={renderSaleItem}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerWrapper}>
            <View style={styles.filterCard}>
              <Text style={styles.sectionTitle}>Filtrar por Fecha</Text>

              <View style={styles.presetRow}>
                {PRESET_OPTIONS.map(option => {
                  const active = activePreset === option.key;
                  return (
                    <Pressable
                      key={option.key}
                      style={[
                        styles.presetChip,
                        active && styles.presetChipActive,
                      ]}
                      onPress={() => handleSelectPreset(option.key)}>
                      <Text
                        style={[
                          styles.presetChipText,
                          active && styles.presetChipTextActive,
                        ]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.dateInputsRow}>
                <View style={styles.dateInputGroup}>
                  <Text style={styles.inputLabel}>Desde (YYYY-MM-DD)</Text>
                  <TextInput
                    style={styles.input}
                    value={fechaInicio}
                    onChangeText={text => {
                      setFechaInicio(text);
                      setActivePreset('custom');
                    }}
                    placeholder="2026-12-01"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <View style={styles.dateInputGroup}>
                  <Text style={styles.inputLabel}>Hasta (YYYY-MM-DD)</Text>
                  <TextInput
                    style={styles.input}
                    value={fechaFin}
                    onChangeText={text => {
                      setFechaFin(text);
                      setActivePreset('custom');
                    }}
                    placeholder="2026-12-07"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              <View style={styles.filterActionsRow}>
                <Pressable
                  style={styles.applyButton}
                  onPress={handleApplyCustomFilter}>
                  <Text style={styles.applyButtonText}>Aplicar filtro</Text>
                </Pressable>
                <Pressable
                  style={styles.clearButton}
                  onPress={handleClearFilters}>
                  <Text style={styles.clearButtonText}>Limpiar</Text>
                </Pressable>
              </View>
            </View>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.summaryRow}>
              <Text style={styles.summaryTitle}>Tickets registrados</Text>
              <Text style={styles.summaryCount}>
                {meta ? `${meta.total_registros} resultados` : '—'}
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.emptyText}>Cargando historial de ventas...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Sin ventas en este periodo</Text>
              <Text style={styles.emptyText}>
                Ajusta el rango de fechas o registra una nueva venta desde POS.
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          sales.length > 0 ? (
            <View style={styles.footerBox}>
              {meta ? (
                <Text style={styles.paginationMeta}>
                  Página {meta.pagina_actual} de {meta.total_paginas}
                </Text>
              ) : null}
              {hasMorePages ? (
                <Pressable
                  style={[
                    styles.loadMoreButton,
                    isLoadingMore && styles.buttonDisabled,
                  ]}
                  onPress={handleLoadMore}
                  disabled={isLoadingMore}>
                  {isLoadingMore ? (
                    <ActivityIndicator color={colors.surface} />
                  ) : (
                    <Text style={styles.loadMoreText}>Cargar más ventas</Text>
                  )}
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
      />

      <SaleDetailModal
        visible={Boolean(selectedSale)}
        saleId={selectedSale?.id ?? null}
        fallbackSale={selectedSale}
        onClose={() => setSelectedSale(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 10,
  },
  headerWrapper: {
    gap: 12,
    marginBottom: 4,
  },
  filterCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  presetChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  presetChipTextActive: {
    color: colors.primary,
  },
  dateInputsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateInputGroup: {
    flex: 1,
    gap: 4,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.text,
  },
  filterActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  applyButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 11,
    alignItems: 'center',
  },
  applyButtonText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '800',
  },
  clearButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: 'center',
  },
  clearButtonText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radii.button,
    padding: 12,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  summaryCount: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
  },
  saleCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  saleTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  saleFolioGroup: {
    flex: 1,
  },
  saleFolio: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  saleDate: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
    fontWeight: '600',
  },
  saleTotal: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primary,
  },
  productName: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  saleBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  methodBadge: {
    backgroundColor: colors.primaryLight,
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  methodBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadge: {
    backgroundColor: colors.successBg,
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusBadgeText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '700',
  },
  controlledBadge: {
    backgroundColor: colors.warningBg,
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  controlledBadgeText: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: '700',
  },
  cashierText: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
    maxWidth: 110,
  },
  centerBox: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  emptyText: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
  footerBox: {
    marginTop: 4,
    gap: 8,
    alignItems: 'center',
  },
  paginationMeta: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
  },
  loadMoreButton: {
    width: '100%',
    backgroundColor: colors.secondary,
    borderRadius: radii.button,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  loadMoreText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '700',
  },
});