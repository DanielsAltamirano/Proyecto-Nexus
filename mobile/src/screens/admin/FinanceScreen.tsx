import React, {useCallback, useRef, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {apiClient, extractApiError} from '../../api/client';
import {useAuth} from '../../context/AuthContext';
import {colors, radii} from '../../theme/colors';
import {
  FinanceReport,
  OperationalExpense,
  PaginatedResponse,
  PaginationMeta,
} from '../../types/api';

export interface FinanceScreenProps {
  onBack?: () => void;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_SIZE = 15;

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

function isPositiveAmount(raw: string): boolean {
  const parsed = Number(raw.replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0;
}

export function FinanceScreen({onBack}: FinanceScreenProps) {
  const {hasRole} = useAuth();
  const isAuthorized = hasRole(['admin', 'superadmin']);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const periodRef = useRef({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });

  const [report, setReport] = useState<FinanceReport | null>(null);
  const [expenses, setExpenses] = useState<OperationalExpense[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [concepto, setConcepto] = useState('');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(toLocalIsoDate(now));
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchFinanceData = useCallback(
    async (
      month: number,
      year: number,
      mode: 'initial' | 'refresh',
    ) => {
      if (!isAuthorized) {
        return;
      }

      if (mode === 'initial') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setErrorMessage(null);

      try {
        const [reportRes, expensesRes] = await Promise.all([
          apiClient.get<FinanceReport>('/finanzas/reporte', {
            params: {mes: month, anio: year},
          }),
          apiClient.get<PaginatedResponse<OperationalExpense>>(
            '/finanzas/gastos',
            {
              params: {mes: month, anio: year, page: 1, per_page: PAGE_SIZE},
            },
          ),
        ]);

        setReport(reportRes.data);
        setExpenses(expensesRes.data.data);
        setMeta(expensesRes.data.meta);
      } catch (error) {
        setErrorMessage(extractApiError(error));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [isAuthorized],
  );

  useFocusEffect(
    useCallback(() => {
      if (!isAuthorized) {
        return;
      }
      void fetchFinanceData(
        periodRef.current.month,
        periodRef.current.year,
        'initial',
      );
    }, [fetchFinanceData, isAuthorized]),
  );

  function updatePeriod(nextMonth: number, nextYear: number) {
    const safeYear = Math.min(2100, Math.max(2000, nextYear));
    setSelectedMonth(nextMonth);
    setSelectedYear(safeYear);
    periodRef.current = {month: nextMonth, year: safeYear};
    void fetchFinanceData(nextMonth, safeYear, 'initial');
  }

  function handleChangeMonth(delta: number) {
    let nextMonth = selectedMonth + delta;
    let nextYear = selectedYear;

    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }

    updatePeriod(nextMonth, nextYear);
  }

  function handleResetCurrentMonth() {
    const current = new Date();
    updatePeriod(current.getMonth() + 1, current.getFullYear());
  }

  async function handleLoadMoreExpenses() {
    if (!meta || isLoadingMore || isLoading) {
      return;
    }
    if (meta.pagina_actual >= meta.total_paginas) {
      return;
    }

    setIsLoadingMore(true);
    setErrorMessage(null);
    try {
      const nextPage = meta.pagina_actual + 1;
      const {data} = await apiClient.get<PaginatedResponse<OperationalExpense>>(
        '/finanzas/gastos',
        {
          params: {
            mes: periodRef.current.month,
            anio: periodRef.current.year,
            page: nextPage,
            per_page: PAGE_SIZE,
          },
        },
      );
      setExpenses(prev => [...prev, ...data.data]);
      setMeta(data.meta);
    } catch (error) {
      setErrorMessage(extractApiError(error));
    } finally {
      setIsLoadingMore(false);
    }
  }

  function openExpenseModal() {
    setConcepto('');
    setMonto('');
    setFecha(toLocalIsoDate(new Date()));
    setFormError(null);
    setModalVisible(true);
  }

  async function handleCreateExpense() {
    const cleanConcepto = concepto.trim();
    const cleanMonto = monto.trim();
    const cleanFecha = fecha.trim();

    if (!cleanConcepto) {
      setFormError('Ingresa el concepto del gasto.');
      return;
    }

    if (!isPositiveAmount(cleanMonto)) {
      setFormError('Ingresa un monto válido mayor a 0.');
      return;
    }

    if (cleanFecha && !DATE_REGEX.test(cleanFecha)) {
      setFormError('La fecha debe tener formato YYYY-MM-DD.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      await apiClient.post('/finanzas/gastos', {
        concepto: cleanConcepto,
        monto: Number(cleanMonto.replace(',', '.')),
        fecha: cleanFecha || undefined,
      });

      setModalVisible(false);
      await fetchFinanceData(
        periodRef.current.month,
        periodRef.current.year,
        'initial',
      );
    } catch (error) {
      setFormError(extractApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isAuthorized) {
    return (
      <View style={styles.restrictedContainer}>
        {onBack ? (
          <Pressable style={styles.backButton} onPress={onBack}>
            <Text style={styles.backButtonText}>← Volver al Panel Admin</Text>
          </Pressable>
        ) : null}
        <View style={styles.restrictedCard}>
          <Text style={styles.restrictedTitle}>Acceso restringido</Text>
          <Text style={styles.restrictedBody}>
            El tablero financiero solo está disponible para los roles admin y
            superadmin.
          </Text>
        </View>
      </View>
    );
  }

  const isSurplus = (report?.resumen.balance_neto ?? 0) >= 0;
  const hasMorePages = Boolean(meta && meta.pagina_actual < meta.total_paginas);

  function renderExpenseItem({item}: {item: OperationalExpense}) {
    return (
      <View style={styles.expenseCard}>
        <View style={styles.expenseHeader}>
          <Text style={styles.expenseConcept} numberOfLines={2}>
            {item.concepto}
          </Text>
          <Text style={styles.expenseAmount}>
            -{formatCurrencyMXN(item.monto)}
          </Text>
        </View>
        <View style={styles.expenseFooter}>
          <Text style={styles.expenseMeta}>
            Fecha: {formatDateShort(item.fecha)}
          </Text>
          <Text style={styles.expenseMeta} numberOfLines={1}>
            Por: {item.registrado_por ?? 'N/A'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={expenses}
        keyExtractor={item => String(item.id_gasto)}
        renderItem={renderExpenseItem}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() =>
              void fetchFinanceData(selectedMonth, selectedYear, 'refresh')
            }
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerWrapper}>
            {onBack ? (
              <Pressable style={styles.backButton} onPress={onBack}>
                <Text style={styles.backButtonText}>
                  ← Volver al Panel Admin
                </Text>
              </Pressable>
            ) : null}

            {/* Selector de Periodo */}
            <View style={styles.card}>
              <View style={styles.periodTopRow}>
                <Text style={styles.sectionTitle}>Periodo Financiero</Text>
                <Pressable
                  style={styles.todayChip}
                  onPress={handleResetCurrentMonth}>
                  <Text style={styles.todayChipText}>Mes actual</Text>
                </Pressable>
              </View>

              <View style={styles.periodSelectorRow}>
                <Pressable
                  style={styles.stepperButton}
                  onPress={() => handleChangeMonth(-1)}>
                  <Text style={styles.stepperButtonText}>‹</Text>
                </Pressable>

                <View style={styles.periodLabelBox}>
                  <Text style={styles.periodMonthText}>
                    {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
                  </Text>
                  <Text style={styles.periodSubText}>
                    {report
                      ? `${formatDateShort(report.periodo.fecha_inicio)} al ${formatDateShort(report.periodo.fecha_fin)}`
                      : 'Consultando rango...'}
                  </Text>
                </View>

                <Pressable
                  style={styles.stepperButton}
                  onPress={() => handleChangeMonth(1)}>
                  <Text style={styles.stepperButtonText}>›</Text>
                </Pressable>
              </View>

              <View style={styles.yearRow}>
                <Pressable
                  style={styles.yearButton}
                  onPress={() => updatePeriod(selectedMonth, selectedYear - 1)}>
                  <Text style={styles.yearButtonText}>
                    Año {selectedYear - 1}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.yearButton}
                  onPress={() => updatePeriod(selectedMonth, selectedYear + 1)}>
                  <Text style={styles.yearButtonText}>
                    Año {selectedYear + 1}
                  </Text>
                </Pressable>
              </View>
            </View>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Tarjetas KPI */}
            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, styles.kpiIncome]}>
                <Text style={styles.kpiLabel}>Ingresos</Text>
                <Text style={styles.kpiIncomeValue}>
                  {formatCurrencyMXN(report?.resumen.total_ingresos ?? 0)}
                </Text>
                <Text style={styles.kpiMeta}>
                  {report?.metricas.numero_transacciones_ventas ?? 0} ventas
                </Text>
              </View>

              <View style={[styles.kpiCard, styles.kpiExpense]}>
                <Text style={styles.kpiLabel}>Egresos</Text>
                <Text style={styles.kpiExpenseValue}>
                  {formatCurrencyMXN(report?.resumen.total_egresos ?? 0)}
                </Text>
                <Text style={styles.kpiMeta}>
                  {report?.metricas.numero_registros_gastos ?? 0} gastos
                </Text>
              </View>
            </View>

            <View style={styles.balanceCard}>
              <View style={styles.balanceTopRow}>
                <View>
                  <Text style={styles.kpiLabel}>Balance Neto</Text>
                  <Text style={styles.balanceValue}>
                    {formatCurrencyMXN(report?.resumen.balance_neto ?? 0)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    isSurplus ? styles.badgeSurplus : styles.badgeDeficit,
                  ]}>
                  <Text
                    style={[
                      styles.statusBadgeText,
                      isSurplus
                        ? styles.badgeSurplusText
                        : styles.badgeDeficitText,
                    ]}>
                    {report?.resumen.estado ?? (isSurplus ? 'Superávit' : 'Déficit')}
                  </Text>
                </View>
              </View>

              <Pressable
                style={styles.primaryButton}
                onPress={openExpenseModal}>
                <Text style={styles.primaryButtonText}>
                  + Registrar gasto operativo
                </Text>
              </Pressable>
            </View>

            <View style={styles.listHeaderRow}>
              <Text style={styles.listTitle}>Gastos del mes</Text>
              <Text style={styles.listCount}>
                {meta ? `${meta.total_registros} registros` : '—'}
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.emptyText}>Cargando reporte financiero...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Sin gastos en este mes</Text>
              <Text style={styles.emptyText}>
                Registra un gasto operativo para actualizar el balance del
                periodo.
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          expenses.length > 0 ? (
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
                  onPress={() => void handleLoadMoreExpenses()}
                  disabled={isLoadingMore}>
                  {isLoadingMore ? (
                    <ActivityIndicator color={colors.surface} />
                  ) : (
                    <Text style={styles.loadMoreText}>Cargar más gastos</Text>
                  )}
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
      />

      {/* Modal Registrar Gasto */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Registrar Gasto Operativo</Text>

            {formError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>Concepto *</Text>
            <TextInput
              style={styles.input}
              value={concepto}
              onChangeText={setConcepto}
              placeholder="Ej. Pago de luz, renta, papelería..."
              placeholderTextColor={colors.muted}
            />

            <Text style={styles.inputLabel}>Monto (MXN) *</Text>
            <TextInput
              style={styles.input}
              value={monto}
              onChangeText={setMonto}
              placeholder="Ej. 1250.00"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
            />

            <Text style={styles.inputLabel}>Fecha (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={fecha}
              onChangeText={setFecha}
              placeholder="2026-12-07"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
                disabled={isSubmitting}>
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.saveButton,
                  isSubmitting && styles.buttonDisabled,
                ]}
                onPress={() => void handleCreateExpense()}
                disabled={isSubmitting}>
                {isSubmitting ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.saveButtonText}>Guardar gasto</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    marginBottom: 2,
  },
  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  backButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  periodTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  todayChip: {
    backgroundColor: colors.primaryLight,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  todayChipText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  periodSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepperButton: {
    width: 40,
    height: 40,
    borderRadius: radii.button,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperButtonText: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
  },
  periodLabelBox: {
    flex: 1,
    alignItems: 'center',
  },
  periodMonthText: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  periodSubText: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  yearRow: {
    flexDirection: 'row',
    gap: 8,
  },
  yearButton: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingVertical: 8,
    alignItems: 'center',
  },
  yearButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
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
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 4,
  },
  kpiIncome: {
    borderLeftWidth: 4,
    borderLeftColor: colors.success,
  },
  kpiExpense: {
    borderLeftWidth: 4,
    borderLeftColor: colors.danger,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
  },
  kpiIncomeValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.success,
  },
  kpiExpenseValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.danger,
  },
  kpiMeta: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
  },
  balanceCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 14,
  },
  balanceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  balanceValue: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 2,
  },
  statusBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeSurplus: {
    backgroundColor: colors.successBg,
  },
  badgeDeficit: {
    backgroundColor: colors.dangerBg,
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  badgeSurplusText: {
    color: colors.success,
  },
  badgeDeficitText: {
    color: colors.danger,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '800',
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  listTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  listCount: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
  },
  expenseCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  expenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  expenseConcept: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  expenseAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.danger,
  },
  expenseFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  expenseMeta: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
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
  loadMoreText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  saveButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '800',
  },
  restrictedContainer: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
    gap: 12,
  },
  restrictedCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 6,
  },
  restrictedTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.danger,
  },
  restrictedBody: {
    fontSize: 14,
    color: colors.muted,
    lineHeight: 20,
  },
});