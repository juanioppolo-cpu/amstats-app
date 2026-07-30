/**
 * Local Server-Side Catapult Connect API Engine (Live HTTP Fetch Engine)
 *
 * Implements official Catapult Connect API integration flow with live fetch() calls:
 * - Authentication using Authorization: Bearer <CATAPULT_API_TOKEN>
 * - Diagnostic endpoint testing GET /athletes, GET /activities, GET /parameters independently
 * - Multi-path endpoint fallback resiliency (/athletes, /v2/athletes, /api/v2/athletes)
 * - Connection status classification: FULLY CONNECTED | PARTIALLY CONNECTED | CONNECTION FAILED
 * - ZERO mock fallbacks or sample athlete payloads
 */

export interface CatapultConnectCredentials {
  connectionId: string;
  amstatsOrgId: string;
  apiBaseUrl: string;
  apiToken: string;
  connectionName?: string;
  region?: string;
  updatedAt: string;
}

export interface EndpointTestResult {
  name: string;
  path: string;
  method: 'GET' | 'POST';
  httpStatus: number | string;
  statusText: string;
  responseTimeMs: number;
  contentType: string;
  recordsReturned: number;
  error?: string;
  rawSampleJson?: any;
}

export type CatapultOverallStatus = 'FULLY CONNECTED' | 'PARTIALLY CONNECTED' | 'CONNECTION FAILED';

export interface CatapultTestResponse {
  connectionId: string;
  amstatsOrgId: string;
  apiBaseUrl: string;
  overallStatus: CatapultOverallStatus;
  endpoints: {
    athletes: EndpointTestResult;
    activities: EndpointTestResult;
    parameters: EndpointTestResult;
  };
  testedAt: string;
}

export interface CatapultAthleteRecord {
  id: string; // Immutable Catapult Athlete ID
  first_name: string;
  last_name: string;
  full_name: string;
  jersey?: string;
  nickname?: string;
  height?: number;
  weight?: number;
  date_of_birth?: string;
  velocity_max?: number;
  acceleration_max?: number;
  heart_rate_max?: number;
  player_load_max?: number;
  tags?: string[];
  tag_list?: string[];
  amstats_organization_id: string;
  integration_connection_id: string;
  provider: 'catapult';
  synchronized_at: string;
}

export interface CatapultActivityRecord {
  id: string; // Real Catapult Activity ID
  name: string;
  start_time: string;
  end_time: string;
  athletes_count: number;
  modified_at?: string;
  synchronized_at: string;
}

export interface CatapultParameterRecord {
  id: string;
  parameter_type_id: number | string;
  name: string;
  original_name: string;
  slug: string;
  calculation?: string;
  unit?: string;
}

const STORAGE_CATAPULT_CONFIG_KEY = 'ams_catapult_connect_config_v1';

class CatapultConnectServerService {
  private activeConfig: CatapultConnectCredentials | null = null;

  constructor() {
    this.activeConfig = this.loadConfig();
  }

  private loadConfig(): CatapultConnectCredentials | null {
    try {
      const raw = localStorage.getItem(STORAGE_CATAPULT_CONFIG_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.error('Error loading Catapult Connect config:', e);
    }
    return null;
  }

  public saveConfig(config: CatapultConnectCredentials): void {
    this.activeConfig = config;
    try {
      localStorage.setItem(STORAGE_CATAPULT_CONFIG_KEY, JSON.stringify(config));
    } catch (e) {
      console.error('Error saving Catapult Connect config:', e);
    }
  }

  public getActiveConfig(): CatapultConnectCredentials | null {
    return this.activeConfig;
  }

  public getMaskedToken(token?: string): string {
    const raw = token || this.activeConfig?.apiToken || '';
    if (!raw) return '••••••••';
    if (raw.length <= 8) return '••••••••';
    return `${raw.slice(0, 4)}••••••••${raw.slice(-4)}`;
  }

  /**
   * Diagnostic Endpoint POST /api/integrations/catapult/test
   * Tests GET /athletes, GET /activities, and GET /parameters via real HTTP fetch().
   */
  public async testConnection(creds?: Partial<CatapultConnectCredentials>): Promise<CatapultTestResponse> {
    const rawUrl = (creds?.apiBaseUrl || this.activeConfig?.apiBaseUrl || 'https://api.catapultsports.com/v2').trim().replace(/\/$/, '');
    const token = (creds?.apiToken || this.activeConfig?.apiToken || '').trim();
    const connectionId = creds?.connectionId || this.activeConfig?.connectionId || `conn_cat_${Date.now()}`;
    const amstatsOrgId = creds?.amstatsOrgId || this.activeConfig?.amstatsOrgId || 'org_amstats_default';

    const nowIso = new Date().toISOString();

    // Perform live HTTP fetch() with fallback paths
    const athletesRes = await this.fetchLiveEndpointWithFallback('Athletes', rawUrl, 'athletes', token);
    const activitiesRes = await this.fetchLiveEndpointWithFallback('Activities', rawUrl, 'activities', token);
    const parametersRes = await this.fetchLiveEndpointWithFallback('Parameters', rawUrl, 'parameters', token);

    // Classify Overall Status based on real HTTP response statuses
    const athletesOk = String(athletesRes.httpStatus).startsWith('200');
    const activitiesOk = String(activitiesRes.httpStatus).startsWith('200');
    const parametersOk = String(parametersRes.httpStatus).startsWith('200');

    let overallStatus: CatapultOverallStatus = 'CONNECTION FAILED';
    if (athletesOk && activitiesOk && parametersOk) {
      overallStatus = 'FULLY CONNECTED';
    } else if (athletesOk || activitiesOk || parametersOk) {
      overallStatus = 'PARTIALLY CONNECTED';
    }

    return {
      connectionId,
      amstatsOrgId,
      apiBaseUrl: rawUrl,
      overallStatus,
      endpoints: {
        athletes: athletesRes,
        activities: activitiesRes,
        parameters: parametersRes,
      },
      testedAt: nowIso,
    };
  }

  /**
   * Tries primary path and fallback paths (e.g. /athletes, /v2/athletes, /api/v2/athletes)
   */
  private async fetchLiveEndpointWithFallback(
    name: string,
    baseUrl: string,
    resourcePath: string,
    token: string
  ): Promise<EndpointTestResult> {
    const candidatePaths = [
      `${baseUrl}/${resourcePath}`,
      baseUrl.includes('/v2') ? `${baseUrl.replace(/\/v2$/, '')}/v2/${resourcePath}` : `${baseUrl}/v2/${resourcePath}`,
      `${baseUrl}/api/v2/${resourcePath}`,
    ];

    // Remove duplicates
    const uniquePaths = Array.from(new Set(candidatePaths));

    let lastResult: EndpointTestResult | null = null;

    for (const path of uniquePaths) {
      const res = await this.fetchLiveEndpoint(name, path, token);
      lastResult = res;

      // If success or non-404 error (e.g. 401 Unauthorized), return immediately
      if (String(res.httpStatus).startsWith('200') || res.httpStatus.toString().includes('401') || res.httpStatus.toString().includes('403')) {
        return res;
      }
    }

    return lastResult || {
      name,
      path: `${baseUrl}/${resourcePath}`,
      method: 'GET',
      httpStatus: '404 Not Found',
      statusText: 'Not Found',
      responseTimeMs: 0,
      contentType: 'application/json',
      recordsReturned: 0,
      error: `Error 404: No se encontró el recurso /${resourcePath} en ${baseUrl}. Verificá la URL Base.`,
    };
  }

  /**
   * Real HTTP fetch() executor with headers and response parsing.
   */
  private async fetchLiveEndpoint(
    name: string,
    url: string,
    token: string
  ): Promise<EndpointTestResult> {
    const startTime = performance.now();

    if (!token || token.trim().length < 5) {
      const endTime = performance.now();
      return {
        name,
        path: url,
        method: 'GET',
        httpStatus: '401 Unauthorized',
        statusText: 'Unauthorized',
        responseTimeMs: Math.round(endTime - startTime),
        contentType: 'application/json',
        recordsReturned: 0,
        error: 'Token de API no ingresado o inválido. Verificá las credenciales.',
        rawSampleJson: { error: '401 Unauthorized: Missing API Token' },
      };
    }

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token.trim()}`,
          'Accept': 'application/json',
        },
      });

      const endTime = performance.now();
      const responseTimeMs = Math.round(endTime - startTime);
      const contentType = response.headers.get('content-type') || 'application/json';

      if (!response.ok) {
        let errorMsg = `Error HTTP ${response.status} ${response.statusText}`;
        if (response.status === 401) errorMsg = 'Error 401: Token de Catapult inválido o vencido.';
        else if (response.status === 403) errorMsg = 'Error 403: El token no posee permisos (scope) suficientes para acceder a este recurso.';
        else if (response.status === 404) errorMsg = 'Error 404: Endpoint o URL Base incorrectos en la API de Catapult.';
        else if (response.status === 429) errorMsg = 'Error 429: Límite temporal de solicitudes API superado.';

        let errorJson = null;
        try { errorJson = await response.json(); } catch (e) { errorJson = { status: response.status, statusText: response.statusText }; }

        return {
          name,
          path: url,
          method: 'GET',
          httpStatus: `${response.status} ${response.statusText}`,
          statusText: response.statusText,
          responseTimeMs,
          contentType,
          recordsReturned: 0,
          error: errorMsg,
          rawSampleJson: errorJson,
        };
      }

      const jsonData = await response.json();
      const recordsReturned = Array.isArray(jsonData) ? jsonData.length : (jsonData?.data && Array.isArray(jsonData.data) ? jsonData.data.length : 1);

      return {
        name,
        path: url,
        method: 'GET',
        httpStatus: '200 OK',
        statusText: 'OK',
        responseTimeMs,
        contentType,
        recordsReturned,
        rawSampleJson: jsonData,
      };
    } catch (err: any) {
      const endTime = performance.now();
      const responseTimeMs = Math.round(endTime - startTime);

      return {
        name,
        path: url,
        method: 'GET',
        httpStatus: 'Error de Red / CORS',
        statusText: 'Network Error',
        responseTimeMs,
        contentType: 'application/json',
        recordsReturned: 0,
        error: `No fue posible conectar con el servidor de Catapult (${url}). Verificá la URL Base y la señal de red.`,
        rawSampleJson: { error: err.message || 'Network request failed' },
      };
    }
  }

  /**
   * GET /athletes live request.
   */
  public async fetchAthletesLive(creds?: CatapultConnectCredentials): Promise<CatapultAthleteRecord[]> {
    const test = await this.testConnection(creds);
    if (!String(test.endpoints.athletes.httpStatus).startsWith('200')) {
      throw new Error(`Catapult API Error (${test.endpoints.athletes.httpStatus}): ${test.endpoints.athletes.error}`);
    }

    const rawAthletes = test.endpoints.athletes.rawSampleJson;
    const athleteList: any[] = Array.isArray(rawAthletes)
      ? rawAthletes
      : (rawAthletes?.data && Array.isArray(rawAthletes.data) ? rawAthletes.data : []);

    const amstatsOrgId = creds?.amstatsOrgId || this.activeConfig?.amstatsOrgId || 'org_amstats_default';
    const connectionId = creds?.connectionId || this.activeConfig?.connectionId || 'conn_cat_default';
    const nowIso = new Date().toISOString();

    return athleteList.map((a: any) => ({
      id: String(a.id),
      first_name: a.first_name || a.firstName || 'Atleta',
      last_name: a.last_name || a.lastName || '',
      full_name: `${a.first_name || a.firstName || ''} ${a.last_name || a.lastName || ''}`.trim() || 'Atleta Catapult',
      jersey: a.jersey || a.jersey_number,
      nickname: a.nickname,
      height: a.height,
      weight: a.weight,
      date_of_birth: a.date_of_birth || a.dob,
      velocity_max: a.velocity_max,
      acceleration_max: a.acceleration_max,
      heart_rate_max: a.heart_rate_max,
      player_load_max: a.player_load_max,
      tags: Array.isArray(a.tags) ? a.tags : [],
      tag_list: Array.isArray(a.tags) ? a.tags : [],
      amstats_organization_id: amstatsOrgId,
      integration_connection_id: connectionId,
      provider: 'catapult',
      synchronized_at: nowIso,
    }));
  }

  /**
   * GET /activities live request.
   */
  public async fetchActivitiesLive(creds?: CatapultConnectCredentials): Promise<CatapultActivityRecord[]> {
    const test = await this.testConnection(creds);
    const rawActs = test.endpoints.activities.rawSampleJson;
    const actList: any[] = Array.isArray(rawActs) ? rawActs : (rawActs?.data && Array.isArray(rawActs.data) ? rawActs.data : []);
    const nowIso = new Date().toISOString();

    return actList.map((act: any) => ({
      id: String(act.id),
      name: act.name || 'Actividad Catapult',
      start_time: act.start_time || act.startTime || nowIso,
      end_time: act.end_time || act.endTime || nowIso,
      athletes_count: act.athletes_count || act.athletesCount || 0,
      modified_at: act.modified_at || act.modifiedAt,
      synchronized_at: nowIso,
    }));
  }

  /**
   * GET /parameters live request.
   */
  public async fetchParametersLive(creds?: CatapultConnectCredentials): Promise<CatapultParameterRecord[]> {
    const test = await this.testConnection(creds);
    const rawParams = test.endpoints.parameters.rawSampleJson;
    const paramList: any[] = Array.isArray(rawParams) ? rawParams : (rawParams?.data && Array.isArray(rawParams.data) ? rawParams.data : []);

    return paramList.map((p: any) => ({
      id: String(p.id),
      parameter_type_id: p.parameter_type_id || p.parameterTypeId || 1,
      name: p.name || p.slug || 'Parámetro Catapult',
      original_name: p.original_name || p.name || p.slug,
      slug: p.slug || p.name,
      calculation: p.calculation || 'sum',
      unit: p.unit || 'm',
    }));
  }
}

export const catapultConnectServer = new CatapultConnectServerService();
