import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {colors} from '../../theme/colors';

export function AccountScreen() {
  const {user, apiBaseUrl, logout} = useAuth();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Usuario Autenticado</Text>
        <Text style={styles.name}>{user?.name ?? 'Sin nombre'}</Text>
        <Text style={styles.email}>{user?.email ?? '-'}</Text>

        <View style={styles.row}>
          <Text style={styles.label}>Sucursal</Text>
          <Text style={styles.value}>
            {user?.branch_name ?? 'Sucursal general'}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.label}>Teléfono</Text>
          <Text style={styles.value}>{user?.phone ?? 'No registrado'}</Text>
        </View>

        <Text style={[styles.label, styles.rolesHeading]}>Roles asignados</Text>
        <View style={styles.rolesWrap}>
          {(user?.roles ?? []).map(role => (
            <View key={role} style={styles.roleBadge}>
              <Text style={styles.roleText}>{role}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Conexión Backend</Text>
        <Text style={styles.value}>{apiBaseUrl}</Text>
      </View>

      <Pressable style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutText}>Cerrar Sesión</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  email: {
    fontSize: 14,
    color: colors.muted,
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  label: {
    fontSize: 14,
    color: colors.muted,
    fontWeight: '600',
  },
  value: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
  },
  rolesHeading: {
    marginTop: 12,
    marginBottom: 8,
  },
  rolesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  roleBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  roleText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  logoutButton: {
    backgroundColor: colors.danger,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  logoutText: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: '700',
  },
});
