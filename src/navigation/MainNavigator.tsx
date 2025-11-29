// src/navigation/MainNavigator.tsx - ROLE-BASED NAVIGATION
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../stores/auth.store';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Import screens
import { HomeScreen } from '../screens/main/HomeScreen';
import { ScanScreen } from '../screens/main/ScanScreen';
import { CartScreen } from '../screens/main/CartScreen';
import { ProfileScreen } from '../screens/main/ProfileScreen';
import { StoreDashboardScreen } from '../screens/store/StoreDashboardScreen';
import { AffiliateDashboardScreen } from '../screens/affiliate/AffiliateDashboardScreen';

const Tab = createBottomTabNavigator();

export const MainNavigator = () => {
  const { user } = useAuthStore();
  const [userRole, setUserRole] = useState<string>('customer');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUserRole();
  }, [user]);

  const loadUserRole = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      if (data) {
        setUserRole(data.role || 'customer');
      }
    } catch (error) {
      console.error('Error loading user role:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return null; // Or a loading spinner
  }

  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: '#007AFF',
        tabBarInactiveTintColor: '#8E8E93',
        headerShown: false,
      }}
    >
      {/* Customer Tabs - Everyone sees these */}
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color} />
          ),
        }}
      />

      <Tab.Screen
        name="Scan"
        component={ScanScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="scan" size={size} color={color} />
          ),
        }}
      />

      <Tab.Screen
        name="Cart"
        component={CartScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cart" size={size} color={color} />
          ),
        }}
      />

      {/* Store Owner Tab - Only for store owners */}
      {(userRole === 'store_owner' || userRole === 'admin') && (
        <Tab.Screen
          name="Store"
          component={StoreDashboardScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="storefront" size={size} color={color} />
            ),
            title: 'My Store',
          }}
        />
      )}

      {/* Affiliate Tab - Only for affiliates */}
      {(userRole === 'affiliate' || userRole === 'admin') && (
        <Tab.Screen
          name="Affiliate"
          component={AffiliateDashboardScreen}
          options={{
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="star" size={size} color={color} />
            ),
          }}
        />
      )}

      {/* Profile Tab - Everyone sees this */}
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};