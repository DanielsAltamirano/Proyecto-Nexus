import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {extractApiError} from '../../api/client';
import {getSale} from '../../api/sales';
import {colors, radii} from '../../theme/colors';
import {SaleRecord} from '../../types/api';

interface SaleDetailClient {
  id: number;
  nombre: string;
  empresa: string | null;
  telefono: string | null;
}

interface SaleDetailProduct {
  id: number;
  nombre: string;
  sku: string;
}

interface SaleDetailData {
  id_venta: number;
  folio: string;
  total: number;
  cantidad: number;
  metodo_pago: string;
  fecha: string;
  cliente: SaleDetailClient | null;
  producto: SaleDetailProduct | null;
  atendido_por: string;
}

export interface SaleDetailModalProps {
  visible: boolean;
  saleId: number | null;
  fallbackSale?: SaleRecord | null;
  onClose: () => void;
}

function formatCurrencyMXN(value: number | string | null | undefined): string {
  const numeric = typeof value === 'string' ? Number(value) : value ?? 0;
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const sign = safe < 0 ? '-' : '';
  const [intPart, decPart] = Math.abs(safe).toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${formattedInt}.${decPart}`;
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return 'Sin fecha';
  }
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/,
  );
  if (!match) {
    return value;
  }
  const [, year, month, day, hours, minutes] = match;
  if (hours && minutes) {
    return `${day}/${month}/${year} · ${hours}:${minutes}`;
  }
  return `${day}/${month}/${year}`;
}

function formatPaymentMethod(method: string | null | undefined): string {
  if (!method) {
    return 'No especificado';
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

function parseSaleDetail(raw: unknown): SaleDetailData | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id_venta !== 'number' || typeof obj.folio !== 'string') {
    return null;
  }

  const rawClient =
    obj.cliente && typeof obj.cliente === 'object'
      ? (obj.cliente as Record<string, unknown>)
      : null;

  const rawProduct =
    obj.producto && typeof obj.producto === 'object'
      ? (obj.producto as Record<string, unknown>)
      : null;

  return {
    id_venta: obj.id_venta,
    folio: obj.folio,
    total: Number(obj.total ?? 0),
    cantidad: Number(obj.cantidad ?? 1),
    metodo_pago:
      typeof obj.metodo_pago === 'string' ? obj.metodo_pago : 'efectivo',
    fecha: typeof obj.fecha === 'string' ? obj.fecha : '',
    cliente: rawClient
      ? {
          id: Number(rawClient.id ?? 0),
          nombre:
            typeof rawClient.nombre === 'string'
              ? rawClient.nombre
              : 'Cliente',
          empresa:
            typeof rawClient.empresa === 'string' ? rawClient.empresa : null,
          telefono:
            typeof rawClient.telefono === 'string' ? rawClient.telefono : null,
        }
      : null,
    producto: rawProduct
      ? {
          id: Number(rawProduct.id ?? 0),
          nombre:
            typeof rawProduct.nombre === 'string'
              ? rawProduct.nombre
              : 'Producto',
          sku: typeof rawProduct.sku === 'string' ? rawProduct.sku : 'N/A',
        }
      : null,
    atendido_por:
      typeof obj.atendido_por === 'string' ? obj.atendido_por : 'N/A',
  };
}

export function SaleDetailModal({
  visible,
  saleId,
  fallbackSale,
  onClose,
}: SaleDetailModalProps) {
  const [detail, setDetail] = useState<SaleDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDetail = useCallback(async (id: number) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await getSale(id);
      const parsed = parseSaleDetail(response.data);
      if (!parsed) {
        setErrorMessage('No se pudo interpretar el detalle de la venta.');
        setDetail(null);
      } else {
        setDetail(parsed);
      }
    } catch (error) {
      setErrorMessage(extractApiError(error));
      setDetail(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible || saleId === null) {
      setDetail(null);
      setErrorMessage(null);
      return;
    }

    let active = true;

    async function fetchSale() {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const response = await getSale(saleId as number);
        if (!active) {
          return;
        }
        const parsed = parseSaleDetail(response.data);
        if (!parsed) {
          setErrorMessage('No se pudo interpretar el detalle de la venta.');
          setDetail(null);
        } else {
          setDetail(parsed);
        }
      } catch (error) {
        if (active) {
          setErrorMessage(extractApiError(error));
          setDetail(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void fetchSale();

    return () => {
      active = false;
    };
  }, [visible, saleId]);

  const cedulaMedica = fallbackSale?.cedula_medica ?? null;
  const statusLabel = fallbackSale?.status ?? null;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <View style={styles.header}>
            <View style={styles.headerTextGroup}>
              <Text style={styles.headerEyebrow}>Ticket de Venta</Text>
              <Text style={styles.headerFolio}>
                {detail?.folio ?? fallbackSale?.receipt_id ?? 'Consultando...'}
              </Text>
            </View>
            {statusLabel ? (
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>{statusLabel}</Text>
              </View>
            ) : null}
          </View>

          {isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Cargando ticket...</Text>
            </View>
          ) : errorMessage ? (
            <View style={styles.errorContainer}>
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
              {saleId !== null ? (
                <Pressable
                  style={styles.retryButton}
                  onPress={() => void loadDetail(saleId)}>
                  <Text style={styles.retryButtonText}>Reintentar</Text>
                </Pressable>
              ) : null}
            </View>
          ) : detail ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}>
              <View style={styles.totalBanner}>
                <Text style={styles.totalLabel}>Total cobrado</Text>
                <Text style={styles.totalAmount}>
                  {formatCurrencyMXN(detail.total)}
                </Text>
                <Text style={styles.dateText}>
                  {formatDateTime(detail.fecha)}
                </Text>
              </View>

              <View style={styles.sectionBox}>
                <Text style={styles.sectionTitle}>Producto</Text>
                <View style={styles.row}>
                  <Text style={styles.label}>Artículo</Text>
                  <Text style={styles.value}>
                    {detail.producto?.nombre ?? 'Sin producto asignado'}
                  </Text>
                </View>
                {detail.producto?.sku ? (
                  <View style={styles.row}>
                    <Text style={styles.label}>SKU</Text>
                    <Text style={styles.value}>{detail.producto.sku}</Text>
                  </View>
                ) : null}
                <View style={styles.row}>
                  <Text style={styles.label}>Cantidad</Text>
                  <Text style={styles.value}>
                    {detail.cantidad}{' '}
                    {detail.cantidad === 1 ? 'unidad' : 'unidades'}
                  </Text>
                </View>
              </View>

              <View style={styles.sectionBox}>
                <Text style={styles.sectionTitle}>Cliente y Operación</Text>
                <View style={styles.row}>
                  <Text style={styles.label}>Cliente</Text>
                  <Text style={styles.value}>
                    {detail.cliente ? detail.cliente.nombre : 'Cliente General'}
                  </Text>
                </View>
                {detail.cliente?.empresa ? (
                  <View style={styles.row}>
                    <Text style={styles.label}>Empresa</Text>
                    <Text style={styles.value}>{detail.cliente.empresa}</Text>
                  </View>
                ) : null}
                {detail.cliente?.telefono ? (
                  <View style={styles.row}>
                    <Text style={styles.label}>Teléfono</Text>
                    <Text style={styles.value}>{detail.cliente.telefono}</Text>
                  </View>
                ) : null}
                <View style={styles.row}>
                  <Text style={styles.label}>Método de pago</Text>
                  <Text style={styles.value}>
                    {formatPaymentMethod(detail.metodo_pago)}
                  </Text>
                </View>
                <View style={styles.row}>
                  <Text style={styles.label}>Atendido por</Text>
                  <Text style={styles.value}>{detail.atendido_por}</Text>
                </View>
              </View>

              {cedulaMedica ? (
                <View style={styles.controlledBanner}>
                  <Text style={styles.controlledTitle}>
                    Medicamento Controlado
                  </Text>
                  <Text style={styles.controlledValue}>
                    Cédula médica: {cedulaMedica}
                  </Text>
                </View>
              ) : null}
            </ScrollView>
          ) : null}

          <Pressable style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>Cerrar ticket</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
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
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  headerTextGroup: {
    flex: 1,
  },
  headerEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  headerFolio: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  statusBadge: {
    backgroundColor: colors.successBg,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusBadgeText: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  centerBox: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: colors.muted,
    fontWeight: '600',
  },
  errorContainer: {
    marginBottom: 14,
    gap: 10,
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
  retryButton: {
    backgroundColor: colors.secondary,
    borderRadius: radii.button,
    paddingVertical: 11,
    alignItems: 'center',
  },
  retryButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 14,
  },
  totalBanner: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: radii.card,
    padding: 14,
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
    textTransform: 'uppercase',
  },
  totalAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 2,
  },
  dateText: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
    fontWeight: '600',
  },
  sectionBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  label: {
    fontSize: 13,
    color: colors.muted,
    fontWeight: '600',
  },
  value: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    color: colors.text,
    fontWeight: '700',
  },
  controlledBanner: {
    backgroundColor: colors.warningBg,
    borderRadius: radii.button,
    padding: 12,
  },
  controlledTitle: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  controlledValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  closeButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 6,
  },
  closeButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '800',
  },
});