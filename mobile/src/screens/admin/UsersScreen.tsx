import React, {useCallback, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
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
  PaginatedResponse,
  PaginationMeta,
  StaffUser,
  UserRole,
} from '../../types/api';

export interface UsersScreenProps {
  onBack?: () => void;
}

interface BranchOption {
  id: number;
  name: string;
}

const AVAILABLE_ROLES: Array<{value: UserRole; label: string}> = [
  {value: 'admin', label: 'Admin'},
  {value: 'superadmin', label: 'Superadmin'},
  {value: 'Personal de Mostrador', label: 'Mostrador'},
  {value: 'compras', label: 'Compras'},
  {value: 'Doctor', label: 'Doctor'},
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAGE_SIZE = 15;

function parseBranchesResponse(raw: unknown): BranchOption[] {
  if (!raw || typeof raw !== 'object') {
    return [];
  }
  const obj = raw as Record<string, unknown>;
  const list = Array.isArray(obj.data) ? obj.data : [];

  const parsed: BranchOption[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const item = entry as Record<string, unknown>;
    const id = Number(item.id);
    const name =
      typeof item.name === 'string'
        ? item.name
        : typeof item.nombre === 'string'
          ? item.nombre
          : '';
    if (Number.isFinite(id) && id > 0 && name) {
      parsed.push({id, name});
    }
  }
  return parsed;
}

export function UsersScreen({onBack}: UsersScreenProps) {
  const {hasRole} = useAuth();
  const isAuthorized = hasRole(['admin', 'superadmin']);

  const [users, setUsers] = useState<StaffUser[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [catalogBranches, setCatalogBranches] = useState<BranchOption[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const appliedSearchRef = useRef('');

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [telefono, setTelefono] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    'Personal de Mostrador',
  );
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadBranchesCatalog = useCallback(async () => {
    try {
      const {data} = await apiClient.get<unknown>('/catalogos/sucursales');
      const parsed = parseBranchesResponse(data);
      if (parsed.length > 0) {
        setCatalogBranches(parsed);
      }
    } catch {
      // Si CatalogController aún no está en develop, usamos el respaldo de usuarios
    }
  }, []);

  const fetchUsers = useCallback(
    async (
      page: number,
      search: string,
      mode: 'initial' | 'refresh' | 'append',
    ) => {
      if (!isAuthorized) {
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
        const {data} = await apiClient.get<PaginatedResponse<StaffUser>>(
          '/usuarios',
          {
            params: {
              search: search.trim() || undefined,
              page,
              per_page: PAGE_SIZE,
            },
          },
        );
        setMeta(data.meta);
        setUsers(prev =>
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
    [isAuthorized],
  );

  useFocusEffect(
    useCallback(() => {
      if (!isAuthorized) {
        return;
      }
      void fetchUsers(1, appliedSearchRef.current, 'initial');
      void loadBranchesCatalog();
    }, [fetchUsers, isAuthorized, loadBranchesCatalog]),
  );

  const branchOptions = useMemo<BranchOption[]>(() => {
    if (catalogBranches.length > 0) {
      return catalogBranches;
    }
    const map = new Map<number, string>();
    for (const staff of users) {
      if (staff.branch_id && staff.sucursal) {
        map.set(staff.branch_id, staff.sucursal);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({id, name}));
  }, [catalogBranches, users]);

  function handleSearchSubmit() {
    const query = searchInput.trim();
    appliedSearchRef.current = query;
    void fetchUsers(1, query, 'initial');
  }

  function handleClearSearch() {
    setSearchInput('');
    appliedSearchRef.current = '';
    void fetchUsers(1, '', 'initial');
  }

  function openCreateModal() {
    setNombre('');
    setEmail('');
    setPassword('');
    setTelefono('');
    setSelectedRole('Personal de Mostrador');
    setSelectedBranchId(null);
    setFormError(null);
    setModalVisible(true);
    void loadBranchesCatalog();
  }

  async function handleCreateUser() {
    const cleanName = nombre.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    const cleanPhone = telefono.trim();

    if (!cleanName) {
      setFormError('El nombre del usuario es obligatorio.');
      return;
    }

    if (cleanEmail && !EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Ingresa un correo electrónico válido.');
      return;
    }

    if (cleanPassword && cleanPassword.length < 3) {
      setFormError('La contraseña debe tener al menos 3 caracteres.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      await apiClient.post('/usuarios', {
        nombre: cleanName,
        rol: selectedRole,
        email: cleanEmail || undefined,
        password: cleanPassword || undefined,
        telefono: cleanPhone || undefined,
        branch_id: selectedBranchId ?? undefined,
      });

      setModalVisible(false);
      await fetchUsers(1, appliedSearchRef.current, 'initial');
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
    void fetchUsers(meta.pagina_actual + 1, appliedSearchRef.current, 'append');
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
            La gestión de usuarios y staff es exclusiva para los roles admin y
            superadmin.
          </Text>
        </View>
      </View>
    );
  }

  const hasMorePages = Boolean(meta && meta.pagina_actual < meta.total_paginas);

  function renderUserItem({item}: {item: StaffUser}) {
    return (
      <View style={styles.userCard}>
        <View style={styles.userHeader}>
          <View style={styles.userTitleGroup}>
            <Text style={styles.userName}>{item.nombre}</Text>
            <Text style={styles.userEmail}>{item.email}</Text>
          </View>
          <View style={styles.branchBadge}>
            <Text style={styles.branchBadgeText}>
              {item.sucursal || 'Sin sucursal'}
            </Text>
          </View>
        </View>

        {item.telefono ? (
          <Text style={styles.userPhone}>Tel: {item.telefono}</Text>
        ) : null}

        <View style={styles.rolesRow}>
          {item.roles.length > 0 ? (
            item.roles.map(role => {
              const isElevated = role === 'admin' || role === 'superadmin';
              return (
                <View
                  key={`${item.id}-${role}`}
                  style={[
                    styles.roleBadge,
                    isElevated ? styles.roleBadgeAdmin : styles.roleBadgeStaff,
                  ]}>
                  <Text
                    style={[
                      styles.roleBadgeText,
                      isElevated
                        ? styles.roleBadgeAdminText
                        : styles.roleBadgeStaffText,
                    ]}>
                    {role}
                  </Text>
                </View>
              );
            })
          ) : (
            <View style={styles.roleBadgeStaff}>
              <Text style={styles.roleBadgeStaffText}>Sin rol asignado</Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={users}
        keyExtractor={item => String(item.id)}
        renderItem={renderUserItem}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() =>
              void fetchUsers(1, appliedSearchRef.current, 'refresh')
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

            <View style={styles.card}>
              <View style={styles.topRow}>
                <Text style={styles.sectionTitle}>Directorio de Staff</Text>
                <Text style={styles.countText}>
                  {meta ? `${meta.total_registros} usuarios` : '—'}
                </Text>
              </View>

              <View style={styles.searchRow}>
                <TextInput
                  style={styles.searchInput}
                  value={searchInput}
                  onChangeText={setSearchInput}
                  placeholder="Buscar por nombre o correo..."
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  onSubmitEditing={handleSearchSubmit}
                />
                <Pressable
                  style={styles.searchButton}
                  onPress={handleSearchSubmit}>
                  <Text style={styles.searchButtonText}>Buscar</Text>
                </Pressable>
                {searchInput.length > 0 || appliedSearchRef.current.length > 0 ? (
                  <Pressable
                    style={styles.clearButton}
                    onPress={handleClearSearch}>
                    <Text style={styles.clearButtonText}>✕</Text>
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                style={styles.primaryButton}
                onPress={openCreateModal}>
                <Text style={styles.primaryButtonText}>+ Nuevo usuario</Text>
              </Pressable>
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
              <Text style={styles.emptyText}>Cargando usuarios...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No se encontraron usuarios</Text>
              <Text style={styles.emptyText}>
                Intenta con otro término o da de alta un nuevo integrante del
                equipo.
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          users.length > 0 ? (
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
                    <Text style={styles.loadMoreText}>Cargar más usuarios</Text>
                  )}
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
      />

      {/* Modal Alta de Usuario */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Registrar Usuario</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScroll}
              keyboardShouldPersistTaps="handled">
              {formError ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <Text style={styles.inputLabel}>Nombre completo *</Text>
              <TextInput
                style={styles.input}
                value={nombre}
                onChangeText={setNombre}
                placeholder="Ej. Ana López"
                placeholderTextColor={colors.muted}
              />

              <Text style={styles.inputLabel}>
                Correo electrónico (opcional, se autogenera si se omite)
              </Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="ana@nexuserp.com"
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.inputLabel}>
                Contraseña (opcional, mín. 3 caracteres)
              </Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Por defecto: 123456"
                placeholderTextColor={colors.muted}
                secureTextEntry
              />

              <Text style={styles.inputLabel}>Teléfono</Text>
              <TextInput
                style={styles.input}
                value={telefono}
                onChangeText={setTelefono}
                placeholder="Ej. 4431234567"
                placeholderTextColor={colors.muted}
                keyboardType="phone-pad"
              />

              <Text style={styles.inputLabel}>Rol asignado *</Text>
              <View style={styles.chipsWrap}>
                {AVAILABLE_ROLES.map(roleOption => {
                  const active = selectedRole === roleOption.value;
                  return (
                    <Pressable
                      key={roleOption.value}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setSelectedRole(roleOption.value)}>
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}>
                        {roleOption.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Sucursal</Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  style={[
                    styles.chip,
                    selectedBranchId === null && styles.chipActive,
                  ]}
                  onPress={() => setSelectedBranchId(null)}>
                  <Text
                    style={[
                      styles.chipText,
                      selectedBranchId === null && styles.chipTextActive,
                    ]}>
                    Predeterminada
                  </Text>
                </Pressable>
                {branchOptions.map(branch => {
                  const active = selectedBranchId === branch.id;
                  return (
                    <Pressable
                      key={branch.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setSelectedBranchId(branch.id)}>
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}>
                        {branch.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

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
                onPress={() => void handleCreateUser()}
                disabled={isSubmitting}>
                {isSubmitting ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.saveButtonText}>Crear usuario</Text>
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
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  searchButton: {
    backgroundColor: colors.secondary,
    borderRadius: radii.button,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  searchButtonText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  clearButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  clearButtonText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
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
  userCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  userHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  userTitleGroup: {
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  userEmail: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  branchBadge: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: radii.badge,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  branchBadgeText: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: '700',
  },
  userPhone: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  rolesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  roleBadge: {
    borderRadius: radii.badge,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  roleBadgeAdmin: {
    backgroundColor: colors.primaryLight,
  },
  roleBadgeStaff: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  roleBadgeAdminText: {
    color: colors.primary,
  },
  roleBadgeStaffText: {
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
    maxHeight: '88%',
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  modalScroll: {
    gap: 10,
    paddingBottom: 8,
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
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.primary,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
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