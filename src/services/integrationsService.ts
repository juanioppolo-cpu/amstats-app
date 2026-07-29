import { apiClient } from '@/legacy/api/client';
import { integrationsBackend } from './integrationsBackendAdapter';
import type {
  CatapultCredentials,
  ValdCredentials,
  SyncLogEntry
} from './integrationsBackendAdapter';

export const integrationsService = {
  // CATAPULT ENDPOINTS
  async testCatapult(credentials: CatapultCredentials) {
    try {
      const res = await apiClient.post('/integrations/catapult/test', credentials);
      return res.data;
    } catch {
      return await integrationsBackend.testCatapult(credentials);
    }
  },

  async connectCatapult(credentials: CatapultCredentials) {
    try {
      const res = await apiClient.post('/integrations/catapult/connect', credentials);
      return res.data;
    } catch {
      return await integrationsBackend.connectCatapult(credentials);
    }
  },

  async syncCatapult() {
    try {
      const res = await apiClient.post('/integrations/catapult/sync');
      return res.data;
    } catch {
      return await integrationsBackend.syncCatapult();
    }
  },

  async disconnectCatapult() {
    try {
      const res = await apiClient.delete('/integrations/catapult');
      return res.data;
    } catch {
      return await integrationsBackend.disconnectCatapult();
    }
  },

  // VALD ENDPOINTS
  async testVald(credentials: ValdCredentials) {
    try {
      const res = await apiClient.post('/integrations/vald/test', credentials);
      return res.data;
    } catch {
      return await integrationsBackend.testVald(credentials);
    }
  },

  async connectVald(credentials: ValdCredentials) {
    try {
      const res = await apiClient.post('/integrations/vald/connect', credentials);
      return res.data;
    } catch {
      return await integrationsBackend.connectVald(credentials);
    }
  },

  async syncVald() {
    try {
      const res = await apiClient.post('/integrations/vald/sync');
      return res.data;
    } catch {
      return await integrationsBackend.syncVald();
    }
  },

  async disconnectVald() {
    try {
      const res = await apiClient.delete('/integrations/vald');
      return res.data;
    } catch {
      return await integrationsBackend.disconnectVald();
    }
  },

  // STATUS & LOGS ENDPOINTS
  async getStatus() {
    try {
      const res = await apiClient.get('/integrations/status');
      return res.data;
    } catch {
      return integrationsBackend.getStatus();
    }
  },

  async getLogs(): Promise<SyncLogEntry[]> {
    try {
      const res = await apiClient.get('/integrations/logs');
      return res.data;
    } catch {
      return integrationsBackend.getLogs();
    }
  }
};
