// Conexión tele <-> celulares con PeerJS (WebRTC). La tele es el "servidor".
/* global Peer */
const PREFIX = 'trivia-arcade-v1-';

export function hostPeer(code, { onOpen, onConn, onError }) {
  const peer = new Peer(PREFIX + code);
  peer.on('open', () => onOpen && onOpen());
  peer.on('connection', (conn) => onConn && onConn(conn));
  peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  peer.on('error', (e) => onError && onError(e));
  return peer;
}

/** Cliente del celular con reconexión automática. */
export function joinPeer(code, { onData, onStatus }) {
  let peer = null;
  let conn = null;
  let closed = false;
  let retry = null;

  const status = (s) => onStatus && onStatus(s);

  function connect() {
    if (closed) return;
    clearTimeout(retry);
    if (!peer || peer.destroyed) {
      peer = new Peer();
      peer.on('open', () => openConn());
      peer.on('error', (e) => {
        status(e.type === 'peer-unavailable' ? 'sin-tele' : 'error');
        schedule();
      });
      peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
    } else openConn();
  }

  function openConn() {
    status('conectando');
    conn = peer.connect(PREFIX + code, { reliable: true });
    conn.on('open', () => status('ok'));
    conn.on('data', (d) => onData && onData(d));
    conn.on('close', () => { status('reconectando'); schedule(); });
    conn.on('error', () => { status('reconectando'); schedule(); });
  }

  function schedule() {
    clearTimeout(retry);
    retry = setTimeout(connect, 2500);
  }

  connect();
  return {
    send(msg) { if (conn && conn.open) { conn.send(msg); return true; } return false; },
    close() { closed = true; clearTimeout(retry); peer && peer.destroy(); },
  };
}
