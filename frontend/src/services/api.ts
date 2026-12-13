import axios from 'axios';
import { useEffect, useState } from 'react';

export const api = axios.create({ baseURL: '/api', timeout: 40000 });
api.interceptors.request.use(c => {
  const s = JSON.parse(localStorage.getItem('session') || 'null');
  if (s) c.headers.Authorization = `Bearer ${s.token}`;
  return c;
});
api.interceptors.response.use(undefined, e => {
  if (e.response?.status === 401 && !e.config.url.startsWith('/auth')) { localStorage.removeItem('session'); location.assign('/'); }
  return Promise.reject(e);
});
export const errorText = (e: unknown) =>
  axios.isAxiosError(e) ? e.response?.data?.error ?? 'Cannot reach the backend. Check that it is running on port 5000.' : String(e);

export const errorDetail = (e: unknown) => axios.isAxiosError(e)
  ? { status: e.response?.status, code: e.code, message: e.response?.data?.error as string | undefined }
  : { status: undefined, code: undefined, message: String(e) };

// keep = true shows the previous result while the next one loads (used for search and paging)
export function useApi<T>(url: string, keep = false) {
  const [state, set] = useState<{ data?: T; error?: string }>({});
  useEffect(() => {
    let active = true;
    set(s => (keep ? { data: s.data } : {}));
    api.get<T>(url)
      .then(r => active && set({ data: r.data }))
      .catch(e => active && set({ error: errorText(e) }));
    return () => { active = false; };
  }, [url, keep]);
  return state;
}
