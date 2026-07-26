import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';

export interface User {
  id: string;
  email: string;
  role: 'owner' | 'coach' | 'medical' | 'nutritionist' | 'analyst' | 'player';
  organizationId: string | null;
  fullName: string | null;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<{ token: string }>;
  initializeSession: () => Promise<void>;
}

const MOCK_USERS: Record<string, Omit<User, 'email'>> = {
  'owner@champa.com': {
    id: 'a1111111-1111-1111-1111-111111111111',
    role: 'owner',
    organizationId: '11111111-1111-1111-1111-111111111111',
    fullName: 'Martín Owner',
  },
  'coach@champa.com': {
    id: 'b2222222-2222-2222-2222-222222222222',
    role: 'coach',
    organizationId: '11111111-1111-1111-1111-111111111111',
    fullName: 'Bautista Coach',
  },
  'medical@champa.com': {
    id: 'c3333333-3333-3333-3333-333333333333',
    role: 'medical',
    organizationId: '11111111-1111-1111-1111-111111111111',
    fullName: 'Dr. Juan Medical',
  },
  'player@champa.com': {
    id: 'd4444444-4444-4444-4444-444444444444',
    role: 'player',
    organizationId: '11111111-1111-1111-1111-111111111111',
    fullName: 'Tomás Player',
  },
};

export const authStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: async (email, password) => {
        if (!isSupabaseConfigured) {
          // Local mock authentication fallback
          const lowerEmail = email.toLowerCase();
          const mockUser = MOCK_USERS[lowerEmail];
          if (mockUser) {
            set({
              user: {
                id: mockUser.id,
                email: lowerEmail,
                role: mockUser.role,
                organizationId: mockUser.organizationId,
                fullName: mockUser.fullName,
              },
              token: 'mock-jwt-token',
              isAuthenticated: true,
            });
            return;
          } else {
            // Fallback for custom entries in dev bypass
            set({
              user: {
                id: 'mock-uuid',
                email: lowerEmail,
                role: 'coach',
                organizationId: '11111111-1111-1111-1111-111111111111',
                fullName: 'Dev Coach Bypass',
              },
              token: 'mock-jwt-token',
              isAuthenticated: true,
            });
            return;
          }
        }

        // Real Supabase Authentication
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;

        const session = data.session;
        const authUser = data.user;

        if (!authUser) throw new Error('No user returned from authentication server');

        // Retrieve user profile to check role and organization_id
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('organization_id, role, full_name')
          .eq('id', authUser.id)
          .single();

        if (profileError) {
          // If profile fails, sign out and throw error
          await supabase.auth.signOut();
          throw profileError;
        }

        set({
          user: {
            id: authUser.id,
            email: authUser.email || '',
            role: profile.role,
            organizationId: profile.organization_id,
            fullName: profile.full_name,
          },
          token: session?.access_token || null,
          isAuthenticated: true,
        });
      },

      logout: async () => {
        if (isSupabaseConfigured) {
          await supabase.auth.signOut();
        }
        set({ user: null, token: null, isAuthenticated: false });
      },

      refreshToken: async () => {
        // Return active token or empty string
        return { token: get().token || '' };
      },

      initializeSession: async () => {
        if (!isSupabaseConfigured) return;

        // Try to restore session from Supabase
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('organization_id, role, full_name')
            .eq('id', session.user.id)
            .single();

          if (profile) {
            set({
              user: {
                id: session.user.id,
                email: session.user.email || '',
                role: profile.role,
                organizationId: profile.organization_id,
                fullName: profile.full_name,
              },
              token: session.access_token,
              isAuthenticated: true,
            });
            return;
          }
        }

        // If no session or profile found, reset state
        set({ user: null, token: null, isAuthenticated: false });
      },
    }),
    {
      name: 'ams-auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
