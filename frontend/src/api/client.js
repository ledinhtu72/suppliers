const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

const ACCESS_TOKEN_KEY = "supplier-token";
const REFRESH_TOKEN_KEY = "supplier-refresh-token";
const USER_KEY = "supplier-user";

const getAccessToken = () => localStorage.getItem(ACCESS_TOKEN_KEY) || "";
const getRefreshToken = () => localStorage.getItem(REFRESH_TOKEN_KEY) || "";

const setSession = ({ accessToken, refreshToken, data }) => {
  if (accessToken) {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  }
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
  if (data) {
    localStorage.setItem(USER_KEY, JSON.stringify(data));
  }
};

const clearSession = () => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

const parseJson = async (response) => {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
};

let refreshPromise = null;

const refreshAccessToken = async () => {
  if (!getRefreshToken()) {
    throw new Error("No refresh token available");
  }

  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: getRefreshToken() }),
    })
      .then(async (response) => {
        const data = await parseJson(response);
        if (!response.ok) {
          throw new Error(data.message || "Could not refresh session");
        }
        setSession(data);
        return data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

const buildHeaders = (options = {}) => {
  const headers = { ...(options.headers || {}) };
  if (options.contentType) {
    headers["Content-Type"] = options.contentType;
  }
  if (options.auth !== false) {
    const token = getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
};

const request = async (path, options = {}, retry = true) => {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: options.method || "GET",
    headers: buildHeaders(options),
    body: options.body,
  });

  if (
    response.status === 401 &&
    options.auth !== false &&
    retry &&
    getRefreshToken()
  ) {
    const errorData = await parseJson(response);
    if (
      errorData.code === "AUTH_TOKEN_EXPIRED" ||
      errorData.message?.toLowerCase().includes("expired")
    ) {
      try {
        await refreshAccessToken();
        return request(path, options, false);
      } catch (refreshError) {
        clearSession();
        throw refreshError;
      }
    }
  }

  const data = await parseJson(response);
  if (!response.ok) {
    const error = new Error(data.message || response.statusText || "API error");
    error.code = data.code;
    throw error;
  }
  return data;
};

export {
  BASE_URL,
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_KEY,
  getAccessToken,
  getRefreshToken,
  setSession,
  clearSession,
  parseJson,
  refreshAccessToken,
  request,
};
