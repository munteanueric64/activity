// Legătura directă laptop ↔ telefoane (WebRTC prin PeerJS). Serviciul public PeerJS
// face doar conectarea inițială; mesajele jocului merg apoi între dispozitive.

const PREFIX = 'mima-si-co-';
const PING = 2000;
const SILENCE = 7000;

export const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

// Doar pentru teste locale: ?broker=9000 folosește un server PeerJS de pe același calculator.
const brokerPort = LOCAL ? new URLSearchParams(location.search).get('broker') : null;
const options = brokerPort ? { host: location.hostname, port: Number(brokerPort), path: '/' } : {};

export function newCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint32Array(6))].map((n) => abc[n % abc.length]).join('');
}

export function phoneUrl(code) {
  const url = new URL('telefon.html', location.href);
  url.search = brokerPort ? `?broker=${brokerPort}` : '';
  url.hash = code;
  return url.href;
}

export function hostRoom(code, { onMessage, onClose, onStatus }) {
  let peer;
  const lastSeen = new Map();

  function drop(conn) {
    if (!lastSeen.delete(conn)) return;
    conn.close();
    onClose(conn);
  }

  function open() {
    onStatus('connecting');
    const me = new window.Peer(PREFIX + code, options);
    peer = me;
    me.on('open', () => onStatus('online'));
    me.on('connection', (conn) => {
      conn.on('open', () => lastSeen.set(conn, Date.now()));
      conn.on('data', (msg) => {
        lastSeen.set(conn, Date.now());
        if (msg && typeof msg === 'object' && msg.t !== 'pong') onMessage(conn, msg);
      });
      conn.on('close', () => drop(conn));
      conn.on('error', () => drop(conn));
    });
    // Telefoanele deja conectate rămân conectate; refacem doar legătura cu serviciul.
    me.on('disconnected', () => {
      onStatus('offline');
      setTimeout(() => { if (peer === me && !me.destroyed) me.reconnect(); }, 3000);
    });
    me.on('error', (err) => {
      if (err.type === 'unavailable-id') onStatus('busy');
      else if (!me.open) onStatus('offline');
    });
    me.on('close', () => setTimeout(() => { if (peer === me) open(); }, 3000));
  }
  open();

  setInterval(() => {
    for (const [conn, seen] of [...lastSeen]) {
      if (Date.now() - seen > SILENCE) drop(conn);
      else if (conn.open) conn.send({ t: 'ping' });
    }
  }, PING);

  return { send: (conn, msg) => { if (conn.open) conn.send(msg); } };
}

export function joinRoom(code, { onOpen, onMessage, onStatus }) {
  let peer;
  let conn;
  let seen = 0;
  let started = 0;
  let live = false;

  function connect() {
    peer?.destroy();
    live = false;
    started = Date.now();
    onStatus('connecting');
    const me = new window.Peer(options);
    peer = me;
    me.on('open', () => {
      const c = me.connect(PREFIX + code, { reliable: true });
      conn = c;
      c.on('open', () => {
        if (peer !== me) return;
        live = true;
        seen = Date.now();
        onStatus('online');
        onOpen();
      });
      c.on('data', (msg) => {
        if (peer !== me) return;
        seen = Date.now();
        if (msg.t === 'ping') c.send({ t: 'pong' });
        else onMessage(msg);
      });
      c.on('close', () => lost(me));
    });
    me.on('error', (err) => {
      if (peer === me && !live) onStatus(err.type === 'peer-unavailable' ? 'missing' : 'offline');
    });
  }

  function lost(me) {
    if (peer !== me || !live) return;
    connect();
  }

  function check() {
    if (live ? Date.now() - seen > SILENCE : Date.now() - started > 8000) connect();
  }

  connect();
  setInterval(check, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });

  return { send: (msg) => { if (live && conn.open) conn.send(msg); } };
}
