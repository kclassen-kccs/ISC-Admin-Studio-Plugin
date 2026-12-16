/**
 * Sign-in state and the request interceptor that attaches the plugin token.
 *
 * This file stays out of sailpoint.js on purpose. The shell (useAuth) imports
 * it at startup. sailpoint.js pulls in every ported feature, so importing it
 * from the shell made the first script the whole application and the App
 * Shell gave up before the handshake finished.
 */
import axios from "axios";
import { getApiConfig } from "./pluginSdk";

let _creds = null; // { tenant, identityId }
let _apiBase = null;

export function setCredentials(creds) {
  _creds = creds;
}

export function getCredentials() {
  return _creds;
}

export function clearCredentials() {
  _creds = null;
}

/** The tenant API host this app talks to — for display only. */
export function apiServerHost() {
  try {
    return new URL(_apiBase || window.location.origin).host;
  } catch {
    return window.location.host;
  }
}

const ISC_PREFIX = "/api/isc/";

axios.interceptors.request.use(async (config) => {
  const url = String(config.url || "");
  if (url.startsWith(ISC_PREFIX)) {
    const { baseUrl, token } = await getApiConfig();
    _apiBase = baseUrl;
    config.url = `${baseUrl}/${url.slice(ISC_PREFIX.length)}`;
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
    return config;
  }
  if (url.startsWith("/api/")) {
    // Not an ISC call: a route of the retired Express server.
    const error = new Error("This feature is not yet available in the Identity Security Cloud plugin.");
    error.config = config;
    error.response = { status: 501, data: { error: error.message }, headers: {} };
    error.isPluginUnavailable = true;
    throw error;
  }
  return config;
});
