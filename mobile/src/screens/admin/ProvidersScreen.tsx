import React, {useCallback, useMemo, useState} from 'react';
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
import {PaginatedResponse, PaginationMeta, Provider} from '../../types/api';

export interface ProvidersScreenProps {
  onBack?: () => void;
}

const PAGE_LIMIT = 10;

function normalizeRfc(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

function isValidRfc(raw: string): boolean {
  const clean = normalizeRfc(raw);
  return /^[A-Z0-9Ñ&]{12,13}$/.test(clean);
}

function isValidPhoneMX(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length === 10;
}

export function ProvidersScreen({onBack}: ProvidersScreenProps) {
  const {hasRole} = useAuth();
  const canView = hasRole([
    'admin',
    'superadmin',
    'compras',
    'Personal de Mostrador',
  ]);
  const canCreate = hasRole(['admin', 'superadmin', 'compras']);

  const [providers, setProviders] = useState<Provider[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [filterText, setFilterText] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [razonSocial, setRazonSocial] = useState('');
  const [rfc, setRfc] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchProviders = useCallback(
    async (page: number, mode: 'initial' | 'refresh' | 'append') => {
      if (!canView) {
        return;
      }

      if (mode === 'initial') {
        setIsLoading(true);
      } else if (mode === 'refresh') {
        setIsRefreshing(true);
      } else {
        setIsLoadingMore(true);
      }
      setErrorMessage(null);

      try {
        const {data} = await apiClient.get<PaginatedResponse<Provider>>(
          '/proveedores',
          {
            params: {page, limit: PAGE_LIMIT},
          },
        );
        setMeta(data.meta);
        setProviders(prev =>
          mode === 'append' ? [...prev, ...data.data] : data.data,
        );
      } catch (error) {
        setErrorMessage(extractApiError(error));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }
    },
    [canView],
  );

  useFocusEffect(
    useCallback(() => {
      if (!canView) {
        return;
      }
      void fetchProviders(1, 'initial');
    }, [canView, fetchProviders]),
  );

  const visibleProviders = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    if (!query) {
      return providers;
    }
    return providers.filter(item => {
      const name = (item.razon_social ?? item.name ?? '').toLowerCase();
      const itemRfc = (item.rfc ?? '').toLowerCase();
      return name.includes(query) || itemRfc.includes(query);
    });
  }, [providers, filterText]);

  function openCreateModal() {
    setRazonSocial('');
    setRfc('');
    setTelefono('');
    setDireccion('');
    setFormError(null);
    setModalVisible(true);
  }

  async function handleCreateProvider() {
    const cleanName = razonSocial.trim();
    const cleanRfc = normalizeRfc(rfc);
    const cleanPhone = telefono.trim();
    const cleanAddress = direccion.trim();

    if (!cleanName) {
      setFormError('La razón social es obligatoria.');
      return;
    }

    if (!isValidRfc(cleanRfc)) {
      setFormError(
        'El RFC debe tener 12 o 13 caracteres alfanuméricos sin espacios.',
      );
      return;
    }

    if (cleanPhone && !isValidPhoneMX(cleanPhone)) {
      setFormError('El teléfono debe contener exactamente 10 dígitos.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      await apiClient.post('/proveedores', {
        razon_social: cleanName,
        rfc: cleanRfc,
        telefono: cleanPhone || undefined,
        direccion: cleanAddress || undefined,
      });

      setModalVisible(false);
      await fetchProviders(1, 'initial');
    } catch (error) {
      setFormError(extractApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleLoadMore() {
    if (!meta || isLoadingMore || isLoading) {
      return;
    }
    if (meta.pagina_actual >= meta.total_paginas) {
      return;
    }
    void fetchProviders(meta.pagina_actual + 1, 'append');
  }

  if (!canView) {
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
            Tu rol no tiene permisos para consultar el catálogo de proveedores.
          </Text>
        </View>
      </View>
    );
  }

  const hasMorePages = Boolean(meta && meta.pagina_actual < meta.total_paginas);

  function renderProviderItem({item}: {item: Provider}) {
    const displayName = item.razon_social || item.name || 'Proveedor';
    return (
      <View style={styles.providerCard}>
        <View style={styles.providerHeader}>
          <Text style={styles.providerName}>{displayName}</Text>
          {item.rfc ? (
            <View style={styles.rfcBadge}>
              <Text style={styles.rfcBadgeText}>{item.rfc}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.providerMeta}>
          Teléfono: {item.phone || 'No registrado'}
        </Text>
        <Text style={styles.providerMeta}>
          Dirección: {item.address || 'Sin dirección'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={visibleProviders}
        keyExtractor={item => String(item.id)}
        renderItem={renderProviderItem}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void fetchProviders(1, 'refresh')}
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

            <View style={styles.card}>
              <View style={styles.topRow}>
                <Text style={styles.sectionTitle}>Catálogo de Proveedores</Text>
                <Text style={styles.countText}>
                  {meta ? `${meta.total_registros} registrados` : '—'}
                </Text>
              </View>

              <TextInput
                style={styles.input}
                value={filterText}
                onChangeText={setFilterText}
                placeholder="Filtrar por razón social o RFC..."
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
              />

              {canCreate ? (
                <Pressable
                  style={styles.primaryButton}
                  onPress={openCreateModal}>
                  <Text style={styles.primaryButtonText}>
                    + Nuevo proveedor
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.emptyText}>Cargando proveedores...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Sin proveedores encontrados</Text>
              <Text style={styles.emptyText}>
                {filterText.trim()
                  ? 'No hay coincidencias con tu búsqueda actual.'
                  : 'Agrega un proveedor para comenzar a gestionar compras.'}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          providers.length > 0 ? (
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
                    <Text style={styles.loadMoreText}>
                      Cargar más proveedores
                    </Text>
                  )}
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
      />

      {/* Modal Alta de Proveedor */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Nuevo Proveedor</Text>

            {formError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>Razón Social *</Text>
            <TextInput
              style={styles.input}
              value={razonSocial}
              onChangeText={setRazonSocial}
              placeholder="Ej. Distribuidora Farmacéutica SA"
              placeholderTextColor={colors.muted}
            />

            <Text style={styles.inputLabel}>RFC (12-13 caracteres) *</Text>
            <TextInput
              style={styles.input}
              value={rfc}
              onChangeText={text => setRfc(text.toUpperCase())}
              placeholder="Ej. XAXX010101000"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              maxLength={13}
            />

            <Text style={styles.inputLabel}>Teléfono (10 dígitos)</Text>
            <TextInput
              style={styles.input}
              value={telefono}
              onChangeText={setTelefono}
              placeholder="Ej. 4431234567"
              placeholderTextColor={colors.muted}
              keyboardType="phone-pad"
            />

            <Text style={styles.inputLabel}>Dirección</Text>
            <TextInput
              style={styles.input}
              value={direccion}
              onChangeText={setDireccion}
              placeholder="Calle, número, colonia y ciudad"
              placeholderTextColor={colors.muted}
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
                onPress={() => void handleCreateProvider()}
                disabled={isSubmitting}>
                {isSubmitting ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.saveButtonText}>Guardar</Text>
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
  topRow: {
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
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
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
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 14,
    fontWeight: '800',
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
  providerCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
  },
  providerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 2,
  },
  providerName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  rfcBadge: {
    backgroundColor: colors.primaryLight,
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  rfcBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  providerMeta: {
    fontSize: 13,
    color: colors.textSecondary,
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