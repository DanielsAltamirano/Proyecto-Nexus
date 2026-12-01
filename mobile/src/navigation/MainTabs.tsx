import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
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

export function MainTabs() {
  const {hasRole} = useAuth();
  const canSeeAdminTab = hasRole(['admin', 'superadmin', 'compras']);

  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: {backgroundColor: colors.primary},
        headerTintColor: colors.surface,
        headerTitleStyle: {fontWeight: '700'},
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: {fontSize: 11, fontWeight: '600'},
      }}>
      <Tab.Screen
        name="POS"
        component={PosScreen}
        options={{title: 'POS Móvil'}}
      />
      <Tab.Screen
        name="Clientes"
        component={ClientsScreen}
        options={{title: 'Clientes'}}
      />
      <Tab.Screen
        name="Inventario"
        component={InventoryScreen}
        options={{title: 'Inventario'}}
      />
      <Tab.Screen
        name="Ventas"
        component={SalesHistoryScreen}
        options={{title: 'Ventas'}}
      />
      {canSeeAdminTab ? (
        <Tab.Screen
          name="Admin"
          component={AdminHubScreen}
          options={{title: 'Admin'}}
        />
      ) : null}
      <Tab.Screen
        name="Cuenta"
        component={AccountScreen}
        options={{title: 'Cuenta'}}
      />
    </Tab.Navigator>
  );
}
