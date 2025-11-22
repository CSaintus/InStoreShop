// src/stores/cart.store.ts

import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { CartItem, Product } from '../types';
import { useAuthStore } from './auth.store';
import { useStoreStore } from './store.store';

interface CartState {
  items: CartItem[];
  loading: boolean;
  
  // Computed values
  total: number;
  tax: number;
  grandTotal: number;
  itemCount: number;
  
  // Actions
  addItem: (product: Product, quantity?: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  loadCart: () => Promise<void>;
  syncWithBackend: () => Promise<void>;
}

const TAX_RATE = 0.0825; // 8.25% tax rate (adjust as needed)

const calculateTotals = (items: CartItem[]) => {
  const total = items.reduce((sum, item) => sum + item.subtotal, 0);
  const tax = total * TAX_RATE;
  const grandTotal = total + tax;
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  
  return { total, tax, grandTotal, itemCount };
};

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  loading: false,
  total: 0,
  tax: 0,
  grandTotal: 0,
  itemCount: 0,

  addItem: async (product: Product, quantity = 1) => {
    try {
      const { items } = get();
      const { user } = useAuthStore.getState();
      const { selectedStore } = useStoreStore.getState();

      if (!user || !selectedStore) {
        throw new Error('User must be logged in and store must be selected');
      }

      // Check if item already exists
      const existingItemIndex = items.findIndex(
        (item) => item.product.id === product.id
      );

      let newItems: CartItem[];

      if (existingItemIndex !== -1) {
        // Update quantity
        newItems = [...items];
        const newQuantity = newItems[existingItemIndex].quantity + quantity;
        newItems[existingItemIndex] = {
          ...newItems[existingItemIndex],
          quantity: newQuantity,
          subtotal: product.price * newQuantity,
        };
      } else {
        // Add new item
        const newItem: CartItem = {
          id: `temp-${Date.now()}`, // Temporary ID
          product,
          quantity,
          subtotal: product.price * quantity,
        };
        newItems = [...items, newItem];
      }

      const totals = calculateTotals(newItems);
      set({ items: newItems, ...totals });

      // Sync with backend
      await get().syncWithBackend();
    } catch (error: any) {
      throw new Error(error.message || 'Failed to add item to cart');
    }
  },

  removeItem: async (productId: string) => {
    try {
      const { items } = get();
      const newItems = items.filter((item) => item.product.id !== productId);
      
      const totals = calculateTotals(newItems);
      set({ items: newItems, ...totals });

      // Sync with backend
      await get().syncWithBackend();
    } catch (error: any) {
      throw new Error(error.message || 'Failed to remove item from cart');
    }
  },

  updateQuantity: async (productId: string, quantity: number) => {
    try {
      if (quantity <= 0) {
        await get().removeItem(productId);
        return;
      }

      const { items } = get();
      const newItems = items.map((item) => {
        if (item.product.id === productId) {
          return {
            ...item,
            quantity,
            subtotal: item.product.price * quantity,
          };
        }
        return item;
      });

      const totals = calculateTotals(newItems);
      set({ items: newItems, ...totals });

      // Sync with backend
      await get().syncWithBackend();
    } catch (error: any) {
      throw new Error(error.message || 'Failed to update quantity');
    }
  },

  clearCart: async () => {
    try {
      set({ loading: true });
      
      const { user } = useAuthStore.getState();
      const { selectedStore } = useStoreStore.getState();

      if (user && selectedStore) {
        // Delete from backend
        const { error } = await supabase
          .from('cart_items')
          .delete()
          .eq('user_id', user.id)
          .eq('store_id', selectedStore.id);

        if (error) throw error;
      }

      set({
        items: [],
        total: 0,
        tax: 0,
        grandTotal: 0,
        itemCount: 0,
        loading: false,
      });
    } catch (error: any) {
      set({ loading: false });
      throw new Error(error.message || 'Failed to clear cart');
    }
  },

  loadCart: async () => {
    try {
      set({ loading: true });

      const { user } = useAuthStore.getState();
      const { selectedStore } = useStoreStore.getState();

      if (!user || !selectedStore) {
        set({ loading: false });
        return;
      }

      // Fetch cart items from backend
      const { data, error } = await supabase
        .from('cart_items')
        .select(`
          id,
          quantity,
          product:products(*)
        `)
        .eq('user_id', user.id)
        .eq('store_id', selectedStore.id);

      if (error) throw error;

      const items: CartItem[] = (data || []).map((item: any) => ({
        id: item.id,
        product: item.product,
        quantity: item.quantity,
        subtotal: item.product.price * item.quantity,
      }));

      const totals = calculateTotals(items);
      set({ items, ...totals, loading: false });
    } catch (error: any) {
      set({ loading: false });
      throw new Error(error.message || 'Failed to load cart');
    }
  },

  syncWithBackend: async () => {
    try {
      const { items } = get();
      const { user } = useAuthStore.getState();
      const { selectedStore } = useStoreStore.getState();

      if (!user || !selectedStore) return;

      // Delete all existing cart items for this user and store
      await supabase
        .from('cart_items')
        .delete()
        .eq('user_id', user.id)
        .eq('store_id', selectedStore.id);

      // Insert new cart items
      if (items.length > 0) {
        const cartItems = items.map((item) => ({
          user_id: user.id,
          store_id: selectedStore.id,
          product_id: item.product.id,
          quantity: item.quantity,
        }));

        const { error } = await supabase.from('cart_items').insert(cartItems);

        if (error) throw error;
      }
    } catch (error: any) {
      console.error('Cart sync error:', error);
      // Don't throw - sync errors shouldn't break the cart
    }
  },
}));