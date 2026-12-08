import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {getClient} from '../../api/clients';
import {extractApiError} from '../../api/client';
import {useAuth} from '../../context/AuthContext';
import {colors, radii} from '../../theme/colors';
import {Client} from '../../types/api';
import {formatDateShort} from '../../utils/formatters';
import {
  ClientButton,
  ClientError,
  ClientModalLayout,
  clientStyles,
} from './ClientUI';

export interface ClientDetailModalProps {
  clientId: number;
  onClose: () => void;
  onEdit: (client: Client) => void;
}

function DetailField({label, value}: {label: string; value?: string | null}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={[styles.value, !value && styles.missing]}>
        {value?.trim() || 'No registrado'}
      </Text>
    </View>
  );
}

export function ClientDetailModal({
  clientId,
  onClose,
  onEdit,
}: ClientDetailModalProps) {
  const {hasRole} = useAuth();
  const canManage = hasRole([
    'admin',
    'superadmin',
    'Personal de Mostrador',
    'compras',
    'Doctor',
  ]);
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!canManage) {
      return;
    }
    const current = ++requestId.current;
    setLoading(true);
    setError(null);
    setClient(null);
    try {
      const response = await getClient(clientId);
      if (current !== requestId.current) {
        return;
      }
      if (!response.success) {
        throw new Error('No fue posible consultar la ficha de este cliente.');
      }
      setClient(response.data);
    } catch (failure) {
      if (current === requestId.current) {
        setError(extractApiError(failure));
      }
    } finally {
      if (current === requestId.current) {
        setLoading(false);
      }
    }
  }, [clientId, canManage]);

  useEffect(() => {
    load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  return (
    <ClientModalLayout
      title="Ficha del cliente"
      subtitle={`NEXUS · CLIENTE #${clientId}`}
      onClose={onClose}>
      {!canManage ? (
        <View style={clientStyles.content}>
          <ClientError message="Tu usuario no tiene acceso a los datos de clientes." />
        </View>
      ) : loading ? (
        <View style={clientStyles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={clientStyles.body}>Consultando datos del cliente…</Text>
        </View>
      ) : error ? (
        <View style={clientStyles.content}>
          <ClientError message={error} />
          <ClientButton
            label="Reintentar consulta"
            onPress={() => load()}
            secondary
          />
        </View>
      ) : client ? (
        <>
          <ScrollView contentContainerStyle={clientStyles.content}>
            <View style={styles.identityCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {client.nombre.trim().slice(0, 1).toUpperCase() || 'C'}
                </Text>
              </View>
              <Text style={styles.name}>{client.nombre}</Text>
              <Text style={styles.company}>
                {client.empresa || 'Cliente particular'}
              </Text>
              <Text style={styles.idLabel}>Registro #{client.id}</Text>
            </View>
            <View style={clientStyles.card}>
              <Text style={clientStyles.sectionTitle}>
                Información de contacto
              </Text>
              <DetailField label="Teléfono" value={client.telefono} />
              <DetailField label="Correo electrónico" value={client.email} />
              <DetailField label="Dirección" value={client.direccion} />
            </View>
            {client.created_at || client.updated_at ? (
              <View style={clientStyles.card}>
                <Text style={clientStyles.sectionTitle}>Registro</Text>
                {client.created_at ? (
                  <DetailField
                    label="Fecha de alta"
                    value={formatDateShort(client.created_at)}
                  />
                ) : null}
                {client.updated_at ? (
                  <DetailField
                    label="Última actualización"
                    value={formatDateShort(client.updated_at)}
                  />
                ) : null}
              </View>
            ) : null}
          </ScrollView>
          <View style={clientStyles.footer}>
            <ClientButton
              label="Editar datos de contacto"
              onPress={() => {
                if (canManage) {
                  onEdit(client);
                }
              }}
            />
          </View>
        </>
      ) : null}
    </ClientModalLayout>
  );
}

const styles = StyleSheet.create({
  identityCard: {
    alignItems: 'center',
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    gap: 8,
  },
  avatar: {
    backgroundColor: colors.primaryLight,
    width: 64,
    height: 64,
    borderRadius: radii.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {color: colors.primary, fontSize: 28, fontWeight: '800'},
  name: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },
  company: {color: colors.muted, fontSize: 15, textAlign: 'center'},
  idLabel: {color: colors.primary, fontSize: 13, fontWeight: '700'},
  field: {
    gap: 5,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  label: {color: colors.muted, fontSize: 12, fontWeight: '700'},
  value: {color: colors.text, fontSize: 16, lineHeight: 23},
  missing: {color: colors.muted, fontStyle: 'italic'},
});
