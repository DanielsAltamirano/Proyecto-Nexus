import React from 'react';
import {StyleSheet, View} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {NexusTopBar} from '../components/NexusChrome';
import {
  AccountIcon,
  AdminIcon,
  ClientsIcon,
  InventoryIcon,
  PosIcon,
  SalesIcon,
} from '../components/NexusIcons';
import {useAuth} from '../context/AuthContext';
import {AccountScreen} from '../screens/account/AccountScreen';
import {AdminHubScreen} from '../screens/admin/AdminHubScreen';
import {ClientsScreen} from '../screens/clients/ClientsScreen';
import {InventoryScreen} from '../screens/inventory/InventoryScreen';
import {PosScreen} from '../screens/pos/PosScreen';
import {SalesHistoryScreen} from '../screens/sales/SalesHistoryScreen';
import {colors} from '../theme/colors';

export type MainTabParamList = {
  POS: undefined;
  Clientes: undefined;
  Inventario: undefined;
  Ventas: undefined;
  Admin: undefined;
  Cuenta: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

function renderTabIcon(
  focused: boolean,
  color: string,
  icon: React.ReactNode,
) {
  return (
    <View style={[styles.iconPill, focused && styles.iconPillActive]}>
      {icon}
    </View>
  );
}

export function MainTabs() {
  const {hasRole} = useAuth();
  const insets = useSafeAreaInsets();
  const canSeeAdminTab = hasRole(['admin', 'superadmin', 'compras']);

  return (
    <Tab.Navigator
      screenOptions={{
        header: () => <NexusTopBar />,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(8, insets.bottom),
          elevation: 8,
        },
      }}>
      <Tab.Screen
        name="POS"
        component={PosScreen}
        options={{
          title: 'POS',
          tabBarIcon: ({focused, color}) =>
            renderTabIcon(focused, color, <PosIcon color={color} size={20} />),
        }}
      />
      <Tab.Screen
        name="Clientes"
        component={ClientsScreen}
        options={{
          title: 'Clientes',
          tabBarIcon: ({focused, color}) =>
            renderTabIcon(
              focused,
              color,
              <ClientsIcon color={color} size={20} />,
            ),
        }}
      />
      <Tab.Screen
        name="Inventario"
        component={InventoryScreen}
        options={{
          title: 'Inventario',
          tabBarIcon: ({focused, color}) =>
            renderTabIcon(
              focused,
              color,
              <InventoryIcon color={color} size={20} />,
            ),
        }}
      />
      <Tab.Screen
        name="Ventas"
        component={SalesHistoryScreen}
        options={{
          title: 'Ventas',
          tabBarIcon: ({focused, color}) =>
            renderTabIcon(
              focused,
              color,
              <SalesIcon color={color} size={20} />,
            ),
        }}
      />
      {canSeeAdminTab ? (
        <Tab.Screen
          name="Admin"
          component={AdminHubScreen}
          options={{
            title: 'Admin',
            tabBarIcon: ({focused, color}) =>
              renderTabIcon(
                focused,
                color,
                <AdminIcon color={color} size={20} />,
              ),
          }}
        />
      ) : null}
      <Tab.Screen
        name="Cuenta"
        component={AccountScreen}
        options={{
          title: 'Cuenta',
          tabBarIcon: ({focused, color}) =>
            renderTabIcon(
              focused,
              color,
              <AccountIcon color={color} size={20} />,
            ),
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  iconPillActive: {
    backgroundColor: colors.primaryLight,
  },
});
