import React, {useState} from 'react';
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
import {useAuth} from '../../context/AuthContext';
import {colors, radii} from '../../theme/colors';
import {Client} from '../../types/api';
import {ClientDetailModal} from './ClientDetailModal';
import {ClientFormModal} from './ClientFormModal';
import {ClientButton, ClientError, clientStyles} from './ClientUI';
import {useClients} from './useClients';

type ClientDialog =
  | {type: 'detail'; clientId: number}
  | {type: 'create'}
  | {type: 'edit'; client: Client}
  | null;

export function ClientsScreen() {
  const {hasRole} = useAuth();
  const canManage = hasRole([
    'admin',
    'superadmin',
    'Personal de Mostrador',
    'compras',
    'Doctor',
  ]);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<ClientDialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const {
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
    hasMore,
  } = useClients(search, canManage);

  function saved(client: Client, message: string) {
    setDialog({type: 'detail', clientId: client.id});
    setNotice(message);
    refresh();
  }

  if (!canManage) {
    return (
      <View style={[clientStyles.screen, clientStyles.content]}>
        <ClientError message="Tu usuario no tiene acceso al módulo de clientes." />
      </View>
    );
  }

  return (
    <View style={clientStyles.screen}>
      <View style={styles.header}>
        <View style={styles.headingRow}>
          <View style={clientStyles.flex}>
            <Text style={clientStyles.eyebrow}>CRM · NEXUS</Text>
            <Text accessibilityRole="header" style={styles.title}>
              Clientes
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Registrar nuevo cliente"
            onPress={() => {
              if (canManage) {
                setDialog({type: 'create'});
              }
            }}
            style={({pressed}) => [
              styles.newButton,
              pressed && clientStyles.pressed,
            ]}>
            <Text style={styles.newButtonText}>+ Nuevo</Text>
          </Pressable>
        </View>
        <Text style={clientStyles.body}>
          Toda la información de tus clientes, en un lugar.
        </Text>
        <View style={styles.searchRow}>
          <TextInput
            testID="client-search"
            accessibilityLabel="Buscar clientes por nombre, empresa, teléfono o correo"
            placeholder="Nombre, empresa, teléfono o correo"
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            maxLength={255}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda de clientes"
              onPress={() => setSearch('')}
              style={styles.clearSearch}>
              <Text style={styles.clearSearchText}>Limpiar</Text>
            </Pressable>
          ) : null}
        </View>
        {meta ? (
          <Text style={styles.resultCount}>
            {meta.total_registros}{' '}
            {meta.total_registros === 1 ? 'cliente' : 'clientes'}
            {search.trim()
              ? meta.total_registros === 1
                ? ' encontrado'
                : ' encontrados'
              : meta.total_registros === 1
              ? ' registrado'
              : ' registrados'}
          </Text>
        ) : null}
      </View>

      {notice ? (
        <View style={styles.notice}>
          <Text accessibilityLiveRegion="polite" style={styles.noticeText}>
            {notice}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar aviso de cliente guardado"
            style={styles.dismissNotice}
            onPress={() => setNotice(null)}>
            <Text style={styles.noticeText}>Cerrar</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        testID="clients-list"
        data={clients}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          error && errorMode !== 'more' ? (
            <View style={styles.feedback}>
              <ClientError message={error} />
              <ClientButton
                label="Reintentar carga"
                onPress={retry}
                secondary
                disabled={loading || refreshing}
              />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            {loading || refreshing ? (
              <>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={clientStyles.body}>Buscando clientes…</Text>
              </>
            ) : !error ? (
              <>
                <Text style={styles.emptySymbol}>CRM</Text>
                <Text style={styles.emptyTitle}>
                  {search.trim()
                    ? 'No encontramos coincidencias'
                    : 'Tu directorio está listo'}
                </Text>
                <Text style={styles.emptyText}>
                  {search.trim()
                    ? 'Prueba otro nombre, empresa, teléfono o correo.'
                    : 'Registra el primer cliente para empezar a organizar sus datos de contacto.'}
                </Text>
                <ClientButton
                  label={
                    search.trim()
                      ? 'Limpiar búsqueda'
                      : 'Registrar primer cliente'
                  }
                  secondary={Boolean(search.trim())}
                  onPress={() =>
                    search.trim() ? setSearch('') : setDialog({type: 'create'})
                  }
                />
              </>
            ) : null}
          </View>
        }
        renderItem={({item}) => (
          <Pressable
            testID={`client-row-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Ver ficha de ${item.nombre}`}
            onPress={() => setDialog({type: 'detail', clientId: item.id})}
            style={({pressed}) => [
              styles.clientCard,
              pressed && styles.cardPressed,
            ]}>
            <View style={styles.clientHeading}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {item.nombre.trim().slice(0, 1).toUpperCase() || 'C'}
                </Text>
              </View>
              <View style={clientStyles.flex}>
                <Text style={styles.clientName} numberOfLines={2}>
                  {item.nombre}
                </Text>
                <Text style={styles.company} numberOfLines={1}>
                  {item.empresa || 'Cliente particular'}
                </Text>
              </View>
              <Text style={styles.chevron} accessibilityElementsHidden>
                ›
              </Text>
            </View>
            <View style={styles.contactSummary}>
              <Text style={styles.contact} numberOfLines={1}>
                Tel. {item.telefono || 'No registrado'}
              </Text>
              <Text style={styles.contact} numberOfLines={1}>
                {item.email || 'Correo no registrado'}
              </Text>
            </View>
            <View style={styles.cardFooter}>
              <Text style={styles.idLabel}>Cliente #{item.id}</Text>
              <Text style={styles.viewDetail}>Ver ficha</Text>
            </View>
          </Pressable>
        )}
        ListFooterComponent={
          clients.length > 0 ? (
            <View style={styles.listFooter}>
              {error && errorMode === 'more' ? (
                <>
                  <ClientError message={error} />
                  <ClientButton
                    label="Reintentar siguiente página"
                    onPress={retry}
                    secondary
                    disabled={loadingMore}
                  />
                </>
              ) : hasMore ? (
                <ClientButton
                  label={
                    loadingMore ? 'Cargando clientes…' : 'Cargar más clientes'
                  }
                  onPress={loadMore}
                  secondary
                  loading={loadingMore}
                  disabled={loading || refreshing}
                />
              ) : null}
              {meta ? (
                <Text style={styles.pageText}>
                  {clients.length} de {meta.total_registros} clientes · Página{' '}
                  {meta.pagina_actual} de {meta.total_paginas}
                </Text>
              ) : null}
            </View>
          ) : undefined
        }
      />

      {dialog?.type === 'detail' ? (
        <ClientDetailModal
          key={`detail-${dialog.clientId}`}
          clientId={dialog.clientId}
          onClose={() => setDialog(null)}
          onEdit={client => setDialog({type: 'edit', client})}
        />
      ) : dialog?.type === 'create' || dialog?.type === 'edit' ? (
        <ClientFormModal
          key={dialog.type === 'edit' ? `edit-${dialog.client.id}` : 'create'}
          client={dialog.type === 'edit' ? dialog.client : undefined}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: 18,
    gap: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  headingRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  title: {color: colors.text, fontSize: 28, fontWeight: '800'},
  newButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingHorizontal: 18,
    minHeight: 48,
    justifyContent: 'center',
  },
  newButtonText: {color: colors.surface, fontSize: 15, fontWeight: '800'},
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    backgroundColor: colors.background,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  clearSearch: {
    minHeight: 44,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  clearSearchText: {color: colors.primary, fontSize: 12, fontWeight: '700'},
  resultCount: {fontSize: 12, color: colors.muted, fontWeight: '600'},
  notice: {
    marginHorizontal: 16,
    marginTop: 12,
    paddingLeft: 14,
    paddingRight: 4,
    backgroundColor: colors.successBg,
    borderRadius: radii.input,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  noticeText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  dismissNotice: {
    paddingHorizontal: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  list: {padding: 16, paddingBottom: 28, flexGrow: 1, gap: 12},
  feedback: {gap: 10, marginBottom: 12},
  clientCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  cardPressed: {backgroundColor: colors.primarySoft},
  clientHeading: {flexDirection: 'row', alignItems: 'center', gap: 12},
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radii.button,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {color: colors.primary, fontSize: 21, fontWeight: '800'},
  clientName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
  },
  company: {color: colors.muted, fontSize: 13, marginTop: 3},
  chevron: {color: colors.primary, fontSize: 28},
  contactSummary: {gap: 4},
  contact: {color: colors.textSecondary, fontSize: 13, lineHeight: 19},
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingTop: 10,
  },
  idLabel: {color: colors.muted, fontSize: 11},
  viewDetail: {color: colors.primary, fontSize: 12, fontWeight: '800'},
  emptyCard: {padding: 24, alignItems: 'center', gap: 16},
  emptySymbol: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
    padding: 18,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.card,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyText: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  listFooter: {paddingVertical: 14, gap: 12},
  pageText: {color: colors.muted, fontSize: 12, textAlign: 'center'},
});
