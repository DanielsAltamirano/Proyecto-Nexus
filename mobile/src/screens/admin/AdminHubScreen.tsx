import React, {useEffect, useState} from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {colors, radii} from '../../theme/colors';
import {FinanceScreen} from './FinanceScreen';
import {ProvidersScreen} from './ProvidersScreen';
import {UsersScreen} from './UsersScreen';

type AdminSection = 'hub' | 'finance' | 'providers' | 'users';

export function AdminHubScreen() {
  const {user, hasRole} = useAuth();
  const [activeSection, setActiveSection] = useState<AdminSection>('hub');

  const isAdmin = hasRole(['admin', 'superadmin']);
  const canAccessProviders = hasRole([
    'admin',
    'superadmin',
    'compras',
    'Personal de Mostrador',
  ]);

  useEffect(() => {
    if (activeSection === 'hub') {
      return;
    }

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        setActiveSection('hub');
        return true;
      },
    );

    return () => subscription.remove();
  }, [activeSection]);

  if (activeSection === 'finance') {
    return <FinanceScreen onBack={() => setActiveSection('hub')} />;
  }

  if (activeSection === 'providers') {
    return <ProvidersScreen onBack={() => setActiveSection('hub')} />;
  }

  if (activeSection === 'users') {
    return <UsersScreen onBack={() => setActiveSection('hub')} />;
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <Text style={styles.heroEyebrow}>Panel Administrativo</Text>
        <Text style={styles.heroTitle}>
          {user?.name ?? 'Administrador Nexus'}
        </Text>
        <Text style={styles.heroSubtitle}>
          {user?.branch_name
            ? `Sucursal: ${user.branch_name}`
            : 'Gestión operativa y financiera de Nexus ERP'}
        </Text>
        {user && user.roles.length > 0 ? (
          <View style={styles.rolesRow}>
            {user.roles.map(role => (
              <View key={role} style={styles.roleBadge}>
                <Text style={styles.roleBadgeText}>{role}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {isAdmin ? (
        <Pressable
          style={styles.menuCard}
          onPress={() => setActiveSection('finance')}>
          <View style={styles.cardHeader}>
            <View style={styles.badgePrimary}>
              <Text style={styles.badgePrimaryText}>Solo Admin</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </View>
          <Text style={styles.menuTitle}>Finanzas y Reportes</Text>
          <Text style={styles.menuDescription}>
            Consulta ingresos, egresos, balance mensual (Superávit/Déficit) y
            registra gastos operativos.
          </Text>
        </Pressable>
      ) : null}

      {canAccessProviders ? (
        <Pressable
          style={styles.menuCard}
          onPress={() => setActiveSection('providers')}>
          <View style={styles.cardHeader}>
            <View style={styles.badgeSecondary}>
              <Text style={styles.badgeSecondaryText}>Compras / Admin</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </View>
          <Text style={styles.menuTitle}>Proveedores</Text>
          <Text style={styles.menuDescription}>
            Explora el catálogo paginado de proveedores y da de alta nuevos
            registros validando su RFC.
          </Text>
        </Pressable>
      ) : null}

      {isAdmin ? (
        <Pressable
          style={styles.menuCard}
          onPress={() => setActiveSection('users')}>
          <View style={styles.cardHeader}>
            <View style={styles.badgePrimary}>
              <Text style={styles.badgePrimaryText}>Solo Admin</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </View>
          <Text style={styles.menuTitle}>Usuarios y Staff</Text>
          <Text style={styles.menuDescription}>
            Administra el directorio del personal, revisa roles y sucursales, y
            crea nuevas cuentas del ERP.
          </Text>
        </Pressable>
      ) : null}

      {!isAdmin && !canAccessProviders ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Sin módulos disponibles</Text>
          <Text style={styles.emptyText}>
            Tu rol actual no cuenta con accesos habilitados dentro del panel
            administrativo.
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 14,
    paddingBottom: 28,
    gap: 12,
  },
  heroCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    padding: 16,
    gap: 4,
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  heroSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  rolesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  roleBadge: {
    backgroundColor: colors.primary,
    borderRadius: radii.badge,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleBadgeText: {
    color: colors.surface,
    fontSize: 11,
    fontWeight: '700',
  },
  menuCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  badgePrimary: {
    backgroundColor: colors.primaryLight,
    borderRadius: radii.badge,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgePrimaryText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  badgeSecondary: {
    backgroundColor: colors.warningBg,
    borderRadius: radii.badge,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeSecondaryText: {
    color: colors.warning,
    fontSize: 11,
    fontWeight: '800',
  },
  chevron: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.muted,
  },
  menuTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  menuDescription: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19,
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
});