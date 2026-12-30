/** Whether the stored admin token is still within its lifetime. The server remains the authority. */
export function hasLiveAdminSession(now = Date.now()): boolean {
  try {
    const payload = localStorage.getItem('adminToken')?.split('.')[1];
    if (!payload) return false;
    const claims: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof claims === 'object' && claims !== null && 'exp' in claims && typeof claims.exp === 'number' && claims.exp * 1000 > now;
  } catch {
    return false;
  }
}
