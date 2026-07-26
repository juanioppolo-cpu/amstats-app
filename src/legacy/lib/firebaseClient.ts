import { initializeApp } from 'firebase/app';
import { getAI, GoogleAIBackend } from 'firebase/ai';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = !!(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

let firebaseApp: any = null;
let aiInstance: any = null;

if (isFirebaseConfigured) {
  try {
    firebaseApp = initializeApp(firebaseConfig);
    aiInstance = getAI(firebaseApp, { backend: new GoogleAIBackend() });
  } catch (error) {
    console.error('Failed to initialize Firebase AI Logic:', error);
  }
} else {
  console.warn(
    'Firebase environment variables are missing. ' +
    'Firebase AI Logic will run in offline mock fallback mode.'
  );
}

export { firebaseApp, aiInstance };
