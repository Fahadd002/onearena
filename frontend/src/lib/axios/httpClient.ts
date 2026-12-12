import { ApiResponse } from '@/types/api.type';
import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { getBrowserApiBaseUrl, API_ENDPOINTS, SERVER_API_BASE_URL } from '../api/config';

const isBrowser = typeof window !== "undefined";

let isRefreshing = false;
let failedQueue: Array<{
    resolve: () => void;
    reject: (reason: unknown) => void;
}> = [];

const AUTH_ROUTES = [
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password',
    '/verify-email',
];

const isAuthRoute = (): boolean => {
    if (typeof window === 'undefined') return false;
    const { pathname } = window.location;
    return AUTH_ROUTES.includes(pathname) || pathname.startsWith('/auth');
};

const redirectToLogin = (): void => {
    if (typeof window === 'undefined' || isAuthRoute()) return;
    window.location.href = '/login';
};

const processQueue = (error: unknown) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve();
        }
    });
    
    isRefreshing = false;
    failedQueue = [];
};

async function refreshTokenViaApi(): Promise<void> {
    await axios.post(`${getBrowserApiBaseUrl()}${API_ENDPOINTS.auth.refreshToken}`, undefined, {
        withCredentials: true,
        timeout: 30000,
    });
}

async function getServerCookieHeader(): Promise<string> {
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();
    return cookieStore.getAll().map(cookie => `${cookie.name}=${cookie.value}`).join("; ");
}

const createAxiosInstance = async (): Promise<AxiosInstance> => {
    if (isBrowser) {
        const instance = axios.create({
            baseURL: getBrowserApiBaseUrl(),
            timeout: 30000,
            withCredentials: true,
        });

        // Add response interceptor to handle token refresh on client side
        instance.interceptors.response.use(
            (response) => response,
            async (error: AxiosError) => {
                const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

                if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {

                    // On an auth route there is no session to refresh; retrying would
                    // just spin. Reject and let the caller surface the auth error.
                    if (isAuthRoute()) {
                        return Promise.reject(error);
                    }

                    originalRequest._retry = true;
                    if (isRefreshing) {
                        return new Promise<void>((resolve, reject) => {
                            failedQueue.push({ resolve, reject });
                        }).then(() => {
                            return instance(originalRequest);
                        });
                    }

                    isRefreshing = true;

                    try {
                        await refreshTokenViaApi();
                        processQueue(null);
                        return instance(originalRequest);
                    } catch (err) {
                        processQueue(err);
                        if (axios.isAxiosError(err) && err.response?.status === 401) {
                            redirectToLogin();
                        }
                        return Promise.reject(err);
                    }
                }

                return Promise.reject(error);
            }
        );

        return instance;
    }

    // Server: explicitly forward cookies to API
    const cookieHeader = await getServerCookieHeader();

    const instance = axios.create({
        baseURL: SERVER_API_BASE_URL,
        timeout : 30000,
        headers:{
            'Cookie' : cookieHeader
        }
    })

    return instance;
}

export interface ApiRequestOptions {
    params?: Record<string, unknown>;
    headers?: Record<string, string>;
}

const isFormDataPayload = (data: unknown): data is FormData => {
    return typeof FormData !== "undefined" && data instanceof FormData;
};

const resolveRequestHeaders = (data: unknown, headers?: Record<string, string>) => {
    const resolvedHeaders = { ...(headers ?? {}) };

    // Let axios/browser set multipart boundaries automatically for FormData.
    if (isFormDataPayload(data)) {
        delete resolvedHeaders["Content-Type"];
    }

    return resolvedHeaders;
};

const logRequestFailure = (method: string, endpoint: string, error: unknown) => {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    console.error(
        `${method} request to ${endpoint} failed${status ? ` with status ${status}` : ""}`,
    );
};

const httpGet = async <TData> (endpoint: string, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {        
        const instance = await createAxiosInstance();
        const response = await instance.get<ApiResponse<TData>>(endpoint, {
            params: options?.params,
            headers: options?.headers,
        });
        return response.data;
    } catch (error) {       
        logRequestFailure("GET", endpoint, error);
        throw error;
    }
}

const httpPost = async <TData> (endpoint: string, data: unknown, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {
        const instance = await createAxiosInstance();
        const response = await instance.post<ApiResponse<TData>>(endpoint, data, {
            params: options?.params,
            headers: resolveRequestHeaders(data, options?.headers),
        });
        return response.data;
    } catch (error) {
        logRequestFailure("POST", endpoint, error);
        throw error;
    }
}

const httpPut = async <TData> (endpoint: string, data: unknown, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {
        const instance = await createAxiosInstance();
        const response = await instance.put<ApiResponse<TData>>(endpoint, data, {
            params: options?.params,
            headers: resolveRequestHeaders(data, options?.headers),
        });
        return response.data;
    } catch (error) {
        logRequestFailure("PUT", endpoint, error);
        throw error;
    }
}

const httpPatch = async <TData> (endpoint: string, data: unknown, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {
        const instance = await createAxiosInstance();
        const response = await instance.patch<ApiResponse<TData>>(endpoint, data, {
            params: options?.params,
            headers: resolveRequestHeaders(data, options?.headers),
        });
        return response.data;
    }
    catch (error) {
        logRequestFailure("PATCH", endpoint, error);
        throw error;
    }
}

const httpDelete = async <TData> (endpoint: string, options?: ApiRequestOptions): Promise<ApiResponse<TData>> => {
    try {
        const instance = await createAxiosInstance();
        const response = await instance.delete<ApiResponse<TData>>(endpoint, {
            params: options?.params,
            headers: options?.headers,
        });
        return response.data;
    } catch (error) {
        logRequestFailure("DELETE", endpoint, error);
        throw error;
    }
}

export const httpClient = {
    get: httpGet,
    post: httpPost,
    put: httpPut,
    patch: httpPatch,
    delete: httpDelete,
}
