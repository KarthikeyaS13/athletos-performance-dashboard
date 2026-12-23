import axios from 'axios';

// The app and API share one address (see vercel.ts and vite.config.js), so the browser
// sends the session cookie by itself and scripts never handle it.
const client = axios.create({ baseURL: '/api' });

let handleUnauthorized = () => {};
export const setUnauthorizedHandler = (handler) => {
  handleUnauthorized = handler;
};

let handleDemoRefusal = () => {};
export const setDemoHandler = (handler) => {
  handleDemoRefusal = handler;
};

client.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const { response } = error;
    // No answer, or only an answer from the host in front of a sleeping server
    if (!response || response.status >= 502) {
      const failure = new Error('Could not reach the server. Check your connection and try again.');
      return Promise.reject(Object.assign(failure, { unreachable: true }));
    }

    const message =
      typeof response.data === 'string' ? response.data : response.data?.error || response.data?.message || '';
    const deactivated = response.status === 403 && message.toLowerCase().includes('deactivated');
    if (response.status === 401 || deactivated) handleUnauthorized();
    if (response.data?.demo) handleDemoRefusal();
    return Promise.reject(new Error(message || 'Something went wrong. Please try again.'));
  }
);

export const api = {
  get: (path) => client.get(path),
  post: (path, body) => client.post(path, body),
  put: (path, body) => client.put(path, body),
  delete: (path) => client.delete(path),
};
