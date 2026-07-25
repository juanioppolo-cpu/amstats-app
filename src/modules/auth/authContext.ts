import { createContext } from 'react';
import type { AppSession } from './auth.types';

export interface AuthContextValue {
  session: AppSession;
  isLoading: boolean;
  error: Error | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  reloadSession(): Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
