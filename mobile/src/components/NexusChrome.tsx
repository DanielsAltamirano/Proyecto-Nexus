import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useAuth} from '../context/AuthContext';
import {colors, radii} from '../theme/colors';
import {AccountIcon, ChartBarIcon} from './NexusIcons';

const nexusBanner = require('../assets/nexusbanner.jpeg');

export function NexusTopBar() {
  const insets = useSafeAreaInsets();
  const {user} = useAuth();

  return (
    <View
      style={[
        styles.topBar,
        {paddingTop: Math.max(8, insets.top + 4)},
      ]}>
      <Image source={nexusBanner} style={styles.logo} resizeMode="contain" />

      <View style={styles.userPill}>
        <View style={styles.userAvatar}>
          <AccountIcon color={colors.primary} size={15} />
        </View>
        <View style={styles.userTextWrap}>
          <Text style={styles.userName} numberOfLines={1}>
            {user?.name ?? 'Nexus ERP'}
          </Text>
          <Text style={styles.userBranch} numberOfLines={1}>
            {user?.branch_name ?? user?.roles?.[0] ?? 'En línea'}
          </Text>
        </View>
      </View>
    </View>
  );
}

interface NexusPageHeaderProps {
  title: string;
  subtitle: string;
  icon?: React.ReactNode;
}

export function NexusPageHeader({
  title,
  subtitle,
  icon,
}: NexusPageHeaderProps) {
  return (
    <View style={styles.pageHeader}>
      <View style={styles.headerGlow} />
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerSubRow}>
        <View style={styles.headerSubIcon}>
          {icon ?? <ChartBarIcon color={colors.accent} size={15} />}
        </View>
        <Text style={styles.headerSubtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: {width: 0, height: 2},
  },
  logo: {
    height: 36,
    width: 112,
    borderRadius: 6,
  },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryLight,
    borderRadius: 999,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 11,
    maxWidth: 195,
    gap: 7,
  },
  userAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userTextWrap: {
    flexShrink: 1,
  },
  userName: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  userBranch: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.primary,
  },
  pageHeader: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 4,
    shadowOffset: {width: 0, height: 1},
  },
  headerGlow: {
    position: 'absolute',
    top: -28,
    right: -28,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primarySoft,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.primaryDark,
    letterSpacing: -0.3,
  },
  headerSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  headerSubIcon: {
    marginTop: 1,
  },
  headerSubtitle: {
    flex: 1,
    fontSize: 12,
    color: colors.muted,
    lineHeight: 16,
  },
});
