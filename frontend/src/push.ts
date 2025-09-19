export async function registerPush(vapidPublicKey: string) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const reg = await navigator.serviceWorker.register('/src/push-sw.js');
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) });
  return sub;
}

export async function initPush() {
  try {
    // Fetch public key from backend (falls back to .env in server)
    const res = await fetch('http://localhost:4000/admin/public-vapid');
    if (!res.ok) return null;
    const { publicKey } = await res.json();
    const sub = await registerPush(publicKey);
    if (!sub) return null;
    // send subscription to backend
    await fetch('http://localhost:4000/subscribe', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(sub) });
    return sub;
  } catch (e) {
    console.warn('initPush failed', e);
    return null;
  }
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}
