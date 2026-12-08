import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {NexusPageHeader} from '../../components/NexusChrome';
import {
  AccountIcon,
  ContactlessIcon,
  LogoutIcon,
} from '../../components/NexusIcons';
import {useAuth} from '../../context/AuthContext';
import {colors, radii} from '../../theme/colors';

const nexusBanner = require('../../assets/nexusbanner.jpeg');

export function AccountScreen() {
  const {user, apiBaseUrl, logout} = useAuth();
  const primaryRole = user?.roles?.[0] ?? 'Staff';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}>
      <NexusPageHeader
        title="Mi Perfil"
        subtitle="Credencial digital de Nexus ERP y configuración de tu cuenta."
        icon={<AccountIcon color={colors.accent} size={15} />}
      />

      {/* Tarjeta Nexus calcada de profile/edit.blade.php */}
      <View style={styles.loyaltyWrapper}>
        <Text style={styles.loyaltyHeading}>Mi Tarjeta Nexus</Text>

        <View style={styles.nexusCard}>
          <View style={styles.cardOrbTop} />
          <View style={styles.cardOrbBottom} />

          <View style={styles.cardTopRow}>
            <Image
              source={nexusBanner}
              style={styles.cardLogo}
              resizeMode="contain"
            />
            <ContactlessIcon color="#E9D5FF" size={24} />
          </View>

          <View style={styles.cardCenterStrip}>
            <Text style={styles.cardStripBranch} numberOfLines={1}>
              {user?.branch_name ?? 'Sucursal General'}
            </Text>
            <Text style={styles.cardStripRole} numberOfLines={1}>
              {primaryRole.toUpperCase()}
            </Text>
          </View>

          <View style={styles.cardBottomRow}>
            <View style={styles.cardHolderWrap}>
              <Text style={styles.cardMetaLabel}>TITULAR DE LA TARJETA</Text>
              <Text style={styles.cardHolderName} numberOfLines={1}>
                {(user?.name ?? 'USUARIO NEXUS').toUpperCase()}
              </Text>
            </View>
            <View style={styles.cardIdWrap}>
              <Text style={styles.cardMetaLabel}>ID</Text>
              <Text style={styles.cardIdValue}>
                #{String(user?.id ?? 0).padStart(4, '0')}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Detalles de la cuenta */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Información de Cuenta</Text>

        <View style={styles.row}>
          <Text style={styles.label}>Correo</Text>
          <Text style={styles.value}>{user?.email ?? '-'}</Text>
        </View>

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
        <Text style={styles.apiUrlText}>{apiBaseUrl}</Text>
      </View>

      <Pressable style={styles.logoutButton} onPress={logout}>
        <LogoutIcon color={colors.surface} size={18} />
        <Text style={styles.logoutText}>Cerrar Sesión</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  container: {
    padding: 14,
    paddingBottom: 28,
  },
  loyaltyWrapper: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    padding: 16,
    marginBottom: 14,
    elevation: 1,
  },
  loyaltyHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 12,
  },
  nexusCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#3B0764',
    borderRadius: 16,
    padding: 18,
    minHeight: 190,
    justifyContent: 'space-between',
    elevation: 6,
    shadowColor: '#3B0764',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: {width: 0, height: 6},
  },
  cardOrbTop: {
    position: 'absolute',
    right: -45,
    top: -45,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(168, 85, 247, 0.25)',
  },
  cardOrbBottom: {
    position: 'absolute',
    left: -45,
    bottom: -45,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(139, 92, 246, 0.22)',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardLogo: {
    height: 28,
    width: 96,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  cardCenterStrip: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 14,
  },
  cardStripBranch: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
    flex: 1,
    marginRight: 8,
  },
  cardStripRole: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  cardHolderWrap: {
    flex: 1,
    marginRight: 10,
  },
  cardIdWrap: {
    alignItems: 'flex-end',
  },
  cardMetaLabel: {
    fontSize: 9,
    color: '#E9D5FF',
    letterSpacing: 1.2,
    fontWeight: '700',
    marginBottom: 2,
  },
  cardHolderName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  cardIdValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FACC15',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.muted,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  label: {
    fontSize: 13.5,
    color: colors.muted,
    fontWeight: '600',
  },
  value: {
    fontSize: 13.5,
    color: colors.text,
    fontWeight: '700',
  },
  apiUrlText: {
    fontSize: 13.5,
    color: colors.primary,
    fontWeight: '700',
  },
  rolesHeading: {
    marginTop: 10,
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
    borderRadius: radii.badge,
  },
  roleText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  logoutButton: {
    backgroundColor: colors.danger,
    borderRadius: radii.button,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    elevation: 2,
  },
  logoutText: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: '800',
  },
});
