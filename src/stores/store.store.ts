// src/stores/store.store.ts

import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { Store, Location } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SELECTED_STORE_KEY = '@instore_selected_store';

interface StoreState {
  selectedStore: Store | null;
  nearbyStores: Store[];
  loading: boolean;
  
  // Actions
  selectStore: (store: Store) => Promise<void>;
  loadSelectedStore: () => Promise<void>;
  loadNearbyStores: (location: Location, radiusMiles?: number) => Promise<void>;
  clearSelectedStore: () => Promise<void>;
}

// Helper function to calculate distance between two points (Haversine formula)
const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 3959; // Earth's radius in miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const toRad = (degrees: number): number => {
  return (degrees * Math.PI) / 180;
};

export const useStoreStore = create<StoreState>((set, get) => ({
  selectedStore: null,
  nearbyStores: [],
  loading: false,

  selectStore: async (store: Store) => {
    try {
      // Save to AsyncStorage
      await AsyncStorage.setItem(SELECTED_STORE_KEY, JSON.stringify(store));
      set({ selectedStore: store });
    } catch (error: any) {
      throw new Error(error.message || 'Failed to select store');
    }
  },

  loadSelectedStore: async () => {
    try {
      set({ loading: true });
      
      const storedStore = await AsyncStorage.getItem(SELECTED_STORE_KEY);
      
      if (storedStore) {
        const store: Store = JSON.parse(storedStore);
        
        // Verify store is still active
        const { data, error } = await supabase
          .from('stores')
          .select('*')
          .eq('id', store.id)
          .eq('is_active', true)
          .single();

        if (error) {
          // Store might have been deleted or deactivated
          await AsyncStorage.removeItem(SELECTED_STORE_KEY);
          set({ selectedStore: null, loading: false });
          return;
        }

        set({ selectedStore: data as Store, loading: false });
      } else {
        set({ loading: false });
      }
    } catch (error: any) {
      set({ loading: false });
      console.error('Load selected store error:', error);
    }
  },

  loadNearbyStores: async (location: Location, radiusMiles = 25) => {
    try {
      set({ loading: true });

      // Fetch all active stores
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('is_active', true);

      if (error) throw error;

      // Calculate distances and filter by radius
      const storesWithDistance = (data || [])
        .map((store: any) => {
          const distance = calculateDistance(
            location.latitude,
            location.longitude,
            store.latitude,
            store.longitude
          );

          return {
            ...store,
            distance,
          } as Store;
        })
        .filter((store) => store.distance! <= radiusMiles)
        .sort((a, b) => a.distance! - b.distance!);

      set({
        nearbyStores: storesWithDistance,
        loading: false,
      });
    } catch (error: any) {
      set({ loading: false });
      throw new Error(error.message || 'Failed to load nearby stores');
    }
  },

  clearSelectedStore: async () => {
    try {
      await AsyncStorage.removeItem(SELECTED_STORE_KEY);
      set({ selectedStore: null });
    } catch (error: any) {
      throw new Error(error.message || 'Failed to clear selected store');
    }
  },
}));