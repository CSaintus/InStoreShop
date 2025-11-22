// src/stores/auth.store.ts

import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { User, Session } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  initialized: boolean;
  
  // Actions
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  loading: false,
  initialized: false,

  initialize: async () => {
    try {
      set({ loading: true });

      // Get session from Supabase
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) throw error;

      if (session) {
        // Try to fetch user profile
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle();

        if (profileError) {
          console.error('Profile fetch error:', profileError);
        }

        // If no profile exists, create one
        if (!profile) {
          const newProfile = {
            id: session.user.id,
            email: session.user.email!,
            full_name: session.user.user_metadata?.full_name || null,
            phone: session.user.user_metadata?.phone || null,
          };

          const { data: createdProfile, error: createError } = await supabase
            .from('profiles')
            .insert(newProfile)
            .select()
            .single();

          if (createError) {
            console.error('Profile creation error:', createError);
            // Continue anyway with basic user data
            set({
              user: {
                id: session.user.id,
                email: session.user.email!,
                full_name: session.user.user_metadata?.full_name || undefined,
                phone: session.user.user_metadata?.phone || undefined,
                avatar_url: undefined,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
              session: session as Session,
              initialized: true,
              loading: false,
            });
            return;
          }

          set({
            user: createdProfile as User,
            session: session as Session,
            initialized: true,
            loading: false,
          });
        } else {
          set({
            user: profile as User,
            session: session as Session,
            initialized: true,
            loading: false,
          });
        }
      } else {
        set({ initialized: true, loading: false });
      }

      // Listen for auth changes
      supabase.auth.onAuthStateChange(async (event, session) => {
        console.log('Auth state changed:', event);
        
        if (event === 'SIGNED_IN' && session) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .maybeSingle();

          if (profile) {
            set({
              user: profile as User,
              session: session as Session,
            });
          }
        } else if (event === 'SIGNED_OUT') {
          set({ user: null, session: null });
          await AsyncStorage.clear();
        }
      });
    } catch (error) {
      console.error('Auth initialization error:', error);
      set({ initialized: true, loading: false });
    }
  },

  signIn: async (email: string, password: string) => {
    try {
      set({ loading: true });

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      // Fetch user profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileError) {
        console.error('Profile fetch error:', profileError);
      }

      // If no profile, create one
      if (!profile) {
        const newProfile = {
          id: data.user.id,
          email: data.user.email!,
          full_name: data.user.user_metadata?.full_name || null,
          phone: data.user.user_metadata?.phone || null,
        };

        const { data: createdProfile } = await supabase
          .from('profiles')
          .insert(newProfile)
          .select()
          .single();

        set({
          user: createdProfile as User,
          session: data.session as Session,
          loading: false,
        });
      } else {
        set({
          user: profile as User,
          session: data.session as Session,
          loading: false,
        });
      }
    } catch (error: any) {
      set({ loading: false });
      throw new Error(error.message || 'Failed to sign in');
    }
  },

  signUp: async (email: string, password: string, fullName: string) => {
    try {
      set({ loading: true });

      // Sign up with Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) throw error;
      if (!data.user) throw new Error('No user returned from signup');

      // Create profile
      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        email: email,
        full_name: fullName,
      });

      if (profileError) {
        console.error('Profile creation error:', profileError);
        // Don't throw - the profile might already exist
      }

      set({ loading: false });
    } catch (error: any) {
      set({ loading: false });
      throw new Error(error.message || 'Failed to sign up');
    }
  },

  signOut: async () => {
    try {
      set({ loading: true });
      
      const { error } = await supabase.auth.signOut();
      
      if (error) throw error;

      // Clear all local storage
      await AsyncStorage.clear();

      set({
        user: null,
        session: null,
        loading: false,
      });
    } catch (error: any) {
      set({ loading: false });
      throw new Error(error.message || 'Failed to sign out');
    }
  },

  updateProfile: async (updates: Partial<User>) => {
    try {
      const { user } = get();
      if (!user) throw new Error('No user logged in');

      set({ loading: true });

      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id);

      if (error) throw error;

      set({
        user: { ...user, ...updates },
        loading: false,
      });
    } catch (error: any) {
      set({ loading: false });
      throw new Error(error.message || 'Failed to update profile');
    }
  },

  resetPassword: async (email: string) => {
    try {
      set({ loading: true });

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'instoreapp://reset-password',
      });

      if (error) throw error;

      set({ loading: false });
    } catch (error: any) {
      set({ loading: false });
      throw new Error(error.message || 'Failed to send reset email');
    }
  },
}));