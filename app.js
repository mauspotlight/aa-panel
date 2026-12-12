"use strict";
// Firebase se carga en segundo plano: la pantalla de login aparece de inmediato
let initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updatePassword, deleteUser, sendPasswordResetEmail, setPersistence, inMemoryPersistence, browserLocalPersistence;
let getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, onSnapshot, addDoc, getDocs;
let auth, fdb, secAuth;
const firebaseConfig = {
  apiKey: "AIzaSyDO8TrioJ0d8L0HgyvyMtMt6rWTHQ9lzXo",
  authDomain: "aa-panel-e4566.firebaseapp.com",
  projectId: "aa-panel-e4566",
  storageBucket: "aa-panel-e4566.firebasestorage.app",
  messagingSenderId: "463544231485",
  appId: "1:463544231485:web:0331952c8d9ccdf083ac54"
};
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
const fbReady = Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-auth.js"), import(FB + "firebase-firestore.js")]).then(([A, U, F]) => {
  ({initializeApp} = A);
  ({getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updatePassword, deleteUser, sendPasswordResetEmail, setPersistence, inMemoryPersistence, browserLocalPersistence} = U);
  ({getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, onSnapshot, addDoc, getDocs} = F);
  const fbApp = initializeApp(firebaseConfig);
  auth = getAuth(fbApp); fdb = getFirestore(fbApp);
  // Segunda conexión, solo para crear o cambiar las cuentas de las novias sin cerrar la sesión de la maquilladora
  secAuth = getAuth(initializeApp(firebaseConfig, "cuentas-novias"));
  setPersistence(secAuth, inMemoryPersistence).catch(() => {});
  setPersistence(auth, browserLocalPersistence).catch(() => {});
});

const MODE = document.body.dataset.mode === "admin" ? "admin" : "novia";
const EMAIL_DOMAIN = "novias.aapanel.app";
const emailOf = usuario => usuario + "@" + EMAIL_DOMAIN;


/* ---------- utilidades ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone = o => JSON.parse(JSON.stringify(o || {}));
const isObj = o => o && typeof o === "object" && !Array.isArray(o);
function merge(t, p){ for (const k in p){ if (isObj(p[k]) && isObj(t[k])) merge(t[k], p[k]); else t[k] = isObj(p[k]) ? clone(p[k]) : p[k]; } return t; }
const newId = () => "n" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const today = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
function daysLeft(fecha){ if (!fecha) return null; const d = new Date(fecha + "T00:00:00"); if (isNaN(d)) return null; return Math.round((d - today()) / 864e5); }
function fmtDate(fecha){ if (!fecha) return "Por confirmar"; const d = new Date(fecha + "T12:00:00"); if (isNaN(d)) return "Por confirmar"; return d.toLocaleDateString("es-PE", {weekday:"long", day:"numeric", month:"long", year:"numeric"}); }
function fmtShort(fecha){ if (!fecha) return "Por confirmar"; const d = new Date(fecha + "T12:00:00"); if (isNaN(d)) return "Por confirmar"; return d.toLocaleDateString("es-PE", {day:"numeric", month:"short", year:"numeric"}); }
function fmtHora(h){ if (!h) return ""; const [H, M] = h.split(":").map(Number); if (isNaN(H)) return ""; const ap = H >= 12 ? "p.\u00a0m." : "a.\u00a0m."; return ((H % 12) || 12) + ":" + String(M || 0).padStart(2, "0") + "\u00a0" + ap; }
function money(n){ if (n === "" || n == null || isNaN(Number(n))) return ""; return "US$ " + Number(n).toLocaleString("es-PE", {minimumFractionDigits:2, maximumFractionDigits:2}); }
function leftLabel(n){ if (n == null) return "Sin fecha"; if (n < 0) return "Ya pasó"; if (n === 0) return "Es hoy"; if (n === 1) return "Falta 1 día"; return "Faltan " + n + " días"; }
function slug(s){ return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "").slice(0, 28); }
async function hash(s){
  try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join(""); }
  catch (e) { let h = 5381; for (let i = 0; i < s.length; i++) h = (((h << 5) + h) + s.charCodeAt(i)) >>> 0; return "x" + h.toString(16); }
}
function fechaPass(f){ const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ""); return m ? m[3] + m[2] + m[1] : ""; }
function passOf(b){ return b && b.uid ? fechaPass(b.claveFecha) : ""; }
const normCode = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const PH = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const FOTO = {}; const FOTO_WAIT = {};
function loadFoto(id){
  if (FOTO_WAIT[id]) return FOTO_WAIT[id];
  FOTO_WAIT[id] = getDoc(doc(fdb, "fotos", id)).then(d => {
    const data = d.exists() ? d.data().data : ""; FOTO[id] = data || "";
    document.querySelectorAll('img[src$="#' + id + '"]').forEach(im => { if (data) im.src = data; else im.removeAttribute("src"); });
    document.querySelectorAll('a[href$="#' + id + '"]').forEach(a => { a.dataset.fotoReady = "1"; });
    return FOTO[id];
  }).catch(() => { delete FOTO_WAIT[id]; return ""; });
  return FOTO_WAIT[id];
}
function photoSrc(v){ if (!v) return ""; if (/^data:/.test(v)) return v; if (FOTO[v]) return FOTO[v]; loadFoto(v); return PH + "#" + v; }
async function openFoto(href){
  const w = window.open("", "_blank");
  try {
    const m = /#([A-Za-z0-9_-]+)$/.exec(href); const data = m ? await loadFoto(m[1]) : href;
    if (!data) throw new Error("vacio");
    const blob = await (await fetch(data)).blob(); const url = URL.createObjectURL(blob);
    if (w) w.location.href = url; else location.href = url;
  } catch (e) { if (w) w.close(); toast("No se pudo abrir el archivo."); }
}

let toastT;
function toast(msg){ const r = $("#toast-root"); r.innerHTML = '<div class="toast">' + esc(msg) + "</div>"; clearTimeout(toastT); toastT = setTimeout(() => { r.innerHTML = ""; }, 3200); }

const ARREGLOS = ["Botox", "Plasma rico en plaquetas", "Ácido hialurónico o rellenos", "Peeling", "Láser", "Microblading o micropigmentación", "Lifting o extensiones de pestañas", "Otro"];
const emptyFicha = () => ({skincareManana:"", skincareNoche:"", productosCara:"", productosPelo:"", fotoRostro:"", fotoCabello:"", arreglos:"", arreglosTipos:[], arreglosDetalle:"", actualizado:""});
function fichaOf(b){ return Object.assign(emptyFicha(), b && b.ficha || {}); }
const CAMPOS = [
  ["skincareManana", "01", "Skincare mañana"], ["skincareNoche", "02", "Skincare noche"],
  ["productosCara", "03", "Usa en el rostro"], ["productosPelo", "04", "Usa en el cabello"],
  ["fotoRostro", "05", "Foto de rostro"], ["fotoCabello", "06", "Foto de cabello"],
  ["arreglos", "07", "Arreglos estéticos"], ["arreglosDetalle", "08", "Detalle de arreglos"]
];
function campoVal(f, k){
  if (k === "fotoRostro" || k === "fotoCabello") return f[k] ? "foto:" + f[k] : "";
  if (k === "arreglos") return f.arreglos === "si" ? "Sí" + (f.arreglosTipos && f.arreglosTipos.length ? ": " + f.arreglosTipos.join(", ") : "") : f.arreglos === "no" ? "No" : "";
  return String(f[k] || "").trim();
}
const cut = (t, n) => { t = String(t || ""); return t.length > n ? t.slice(0, n) + "…" : t; };
function historyPatch(b, newF){
  const oldF = fichaOf(b); const now = new Date().toISOString(); const autor = S.preview ? "arenna" : "novia"; const items = [];
  CAMPOS.forEach(([k, n, label]) => {
    const a = campoVal(oldF, k), d = campoVal(newF, k); if (a === d) return;
    const foto = k === "fotoRostro" || k === "fotoCabello";
    items.push({t:now, autor, campo:k, n, label, antes: foto ? (a ? "Tenía foto" : "") : cut(a, 400), despues: foto ? (d ? (a ? "Cambió la foto" : "Subió la foto") : "Quitó la foto") : cut(d, 400)});
  });
  if (!items.length) return {};
  const patch = {historial: items.concat(Array.isArray(b.historial) ? b.historial : []).slice(0, 80)};
  if (autor === "novia") patch.ultimoCambioNovia = now;
  return patch;
}
function hasNew(b){ return !!(b && b.ultimoCambioNovia && b.ultimoCambioNovia > (b.vistoAdmin || "")); }
function fmtWhen(iso){ const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("es-PE", {day:"numeric", month:"short", year:"numeric", hour:"numeric", minute:"2-digit"}); }
function fichaProgress(b){
  const f = fichaOf(b);
  const items = [
    ["Rutina de skincare", !!(f.skincareManana.trim() || f.skincareNoche.trim())],
    ["Productos de rostro", !!f.productosCara.trim()],
    ["Productos de cabello", !!f.productosPelo.trim()],
    ["Foto de rostro", !!f.fotoRostro],
    ["Foto de cabello", !!f.fotoCabello],
    ["Arreglos estéticos", f.arreglos === "si" || f.arreglos === "no"]
  ];
  return {items, done: items.filter(i => i[1]).length, total: items.length};
}

/* ---------- estado ---------- */
const S = {ready:false, mode:"db", slow:false, brides:{}, adminHash:undefined, session:null, view:"login", loginTab:MODE, sel:null, preview:false, dirty:false, pvDirty:false, prevSeen:{}, privDraft:"", busy:false, priv:{}};

/* ---------- datos: Firebase ---------- */
function flat(patch){ const out = {}; for (const k in patch){ const v = patch[k]; if (isObj(v) && Object.keys(v).length){ for (const s in v) out[k + "." + s] = v[s]; } else out[k] = v; } return out; }
let unsub = null;
function listenBrides(q){
  if (unsub) unsub();
  let first = true; const t = setTimeout(() => { if (first){ S.slow = true; render(); } }, 10000);
  unsub = onSnapshot(q, snap => {
    const m = {}; snap.docs.forEach(d => { m[d.id] = clone(d.data()); });
    S.brides = m; clearTimeout(t); S.slow = false;
    if (first){ first = false; afterFirstData(); } else onData();
  }, err => { clearTimeout(t); S.slow = true; console.error(err); if (first){ first = false; afterFirstData(); } else onData(); });
}
function stopListening(){ if (unsub){ unsub(); unsub = null; } S.brides = {}; }
const store = {
  q:Promise.resolve(),
  async init(){
    try { const c = await getDoc(doc(fdb, "config", "admin")); S.adminHash = c.exists() ? (c.data().uid || "") : ""; } catch (e) { S.adminHash = null; }
    S.ready = true;
  },
  run(fn){ const p = this.q.then(fn); this.q = p.catch(() => {}); return p; },
  createBride(id, data){ S.brides[id] = clone(data); return this.run(() => setDoc(doc(fdb, "novias", id), data)); },
  patchBride(id, patch){ if (!S.brides[id]) return Promise.resolve(); merge(S.brides[id], patch); return this.run(() => updateDoc(doc(fdb, "novias", id), flat(patch))); },
  async deleteBride(id){
    const b = S.brides[id]; if (!b) return;
    if (b.uid && b.claveFecha){ try { await cuentas.borrar(b); } catch (e) { console.warn("No se pudo borrar la cuenta", e); } }
    const fotos = await getDocs(query(collection(fdb, "fotos"), where("novia", "==", id)));
    for (const d of fotos.docs) await deleteDoc(d.ref);
    await deleteDoc(doc(fdb, "privado", id));
    await deleteDoc(doc(fdb, "novias", id));
    delete S.brides[id]; delete S.priv[id];
  },
  async getPriv(id){
    try { const d = await getDoc(doc(fdb, "privado", id)); S.priv[id] = d.exists() ? (d.data().notas || "") : ""; } catch (e) { if (S.priv[id] == null) S.priv[id] = ""; }
    return S.priv[id];
  },
  setPriv(id, notas){ S.priv[id] = notas; return this.run(() => setDoc(doc(fdb, "privado", id), {notas, actualizado:new Date().toISOString()})); },
  async dropAsset(v){ if (!v || /^data:/.test(v)) return; try { await deleteDoc(doc(fdb, "fotos", v)); delete FOTO[v]; delete FOTO_WAIT[v]; } catch (e) {} },
  async saveFoto(data, tipo){
    const r = await addDoc(collection(fdb, "fotos"), {novia:S.sel, tipo, data, t:new Date().toISOString()});
    FOTO[r.id] = data; FOTO_WAIT[r.id] = Promise.resolve(data); return r.id;
  },
  async saveImage(file, tipo){
    const big = tipo === "prueba" || tipo === "contrato"; let max = big ? 1600 : 1400; let q = .82; let data = "";
    for (let i = 0; i < 6; i++){
      const c = await shrink(file, max); data = c.toDataURL("image/jpeg", q);
      if (data.length < 900000) break; q = Math.max(.5, q - .08); max = Math.round(max * .85);
    }
    if (data.length >= 990000) throw new Error("grande");
    return this.saveFoto(data, tipo);
  },
  async savePdf(file){
    const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    if (data.length >= 990000) throw new Error("pdfgrande");
    return this.saveFoto(String(data).replace(/^data:[^;]*;/, "data:application/pdf;"), "contrato");
  }
};
/* Cuentas de las novias: contraseña = fecha del matrimonio (DDMMAAAA) */
const cuentas = {
  async crear(usuario, fecha){
    const c = await createUserWithEmailAndPassword(secAuth, emailOf(usuario), fechaPass(fecha));
    const uid = c.user.uid; await signOut(secAuth); return uid;
  },
  async cambiar(b, nuevaFecha){
    const c = await signInWithEmailAndPassword(secAuth, emailOf(b.usuario), fechaPass(b.claveFecha));
    await updatePassword(c.user, fechaPass(nuevaFecha)); await signOut(secAuth);
  },
  async borrar(b){
    const c = await signInWithEmailAndPassword(secAuth, emailOf(b.usuario), fechaPass(b.claveFecha));
    await deleteUser(c.user);
  }
};

function shrink(file, max){
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error("img")); };
    img.src = u;
  });
}
function onData(){
  if (S.session && S.session.role === "novia" && !S.brides[S.session.id]){ logout(); return; }
  if (S.view === "detail" && !S.brides[S.sel]){ S.view = "admin"; S.sel = null; S.dirty = false; }
  if (S.view === "portal" && S.preview && !S.brides[S.sel]){ S.view = "admin"; S.preview = false; S.dirty = false; }
  if (!S.dirty && !S.pvDirty && !S.busy) render();
}
function logout(){ remember(false); bioSetUnlocked(false); stopListening(); S.session = null; S.view = "login"; S.sel = null; S.preview = false; S.dirty = false; S.pvDirty = false; S.prevSeen = {}; S.priv = {}; closeModal(); render(); signOut(auth).catch(() => {}); }

/* ---------- Face ID / Touch ID (bloqueo del panel en este dispositivo) ---------- */
const BIO = "aa-bio";
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
function bioGet(){ try { return JSON.parse(localStorage.getItem(BIO) || "null"); } catch (e) { return null; } }
function bioFor(uid){ const b = bioGet(); return b && b.uid === uid ? b : null; }
function bioUnlocked(){ try { return sessionStorage.getItem(BIO + "-ok") === "1"; } catch (e) { return false; } }
function bioSetUnlocked(on){ try { if (on) sessionStorage.setItem(BIO + "-ok", "1"); else sessionStorage.removeItem(BIO + "-ok"); } catch (e) {} }
const bioName = () => /iPhone|iPad|iPod/.test(navigator.userAgent) ? "Face ID" : /Macintosh/.test(navigator.userAgent) ? "Touch ID" : "huella o rostro";
async function bioCheck(){
  try { S.bioAvail = !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { S.bioAvail = false; }
}
async function bioRegister(){
  const u = auth.currentUser; if (!u) return false;
  const cred = await navigator.credentials.create({publicKey:{
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: {name: "Arenna Panel"},
    user: {id: new TextEncoder().encode(u.uid), name: u.email || "maquilladora", displayName: "Maquilladora Arenna"},
    pubKeyCredParams: [{type:"public-key", alg:-7}, {type:"public-key", alg:-257}],
    authenticatorSelection: {authenticatorAttachment:"platform", userVerification:"required", residentKey:"preferred"},
    timeout: 60000, attestation: "none"
  }});
  localStorage.setItem(BIO, JSON.stringify({id: b64(cred.rawId), uid: u.uid}));
  bioSetUnlocked(true); return true;
}
async function bioVerify(){
  const b = bioGet(); if (!b) return false;
  await navigator.credentials.get({publicKey:{
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    allowCredentials: [{type:"public-key", id: unb64(b.id), transports:["internal"]}],
    userVerification: "required", timeout: 60000
  }});
  return true;
}
function adminRight(){
  const on = auth && auth.currentUser && bioFor(auth.currentUser.uid);
  return '<span class="small muted top-who">Panel de la maquilladora</span>' +
    (S.bioAvail || on ? '<button class="link" data-act="bio-menu">' + (on ? bioName() + " activo" : "Activar " + bioName()) + "</button>" : "") +
    (on ? '<button class="link" data-act="bio-lock">Bloquear</button>' : "") +
    '<button class="link" data-act="logout">Salir</button>';
}
function viewLock(){
  return '<div class="login admin"><aside class="login-side"><span class="mark">Arenna Makeup</span><div><p class="eyebrow">Panel de la maquilladora</p><h1 style="margin-top:16px">Mis novias,<br><em>en orden</em></h1></div><p class="eyebrow">Maquillaje profesional</p></aside>' +
    '<main class="login-main"><div class="login-box"><p class="eyebrow">Panel bloqueado</p><h2 style="margin:10px 0 28px">Desbloquea <em>tu panel</em></h2>' +
    '<div class="stack"><button class="btn" type="button" data-act="bio-unlock">Desbloquear con ' + bioName() + '</button><p class="err" id="login-err"></p>' +
    '<button type="button" class="link" style="align-self:flex-start" data-act="bio-password">Entrar con correo y clave</button></div></div></main></div>';
}

/* ---------- vistas ---------- */
function topBar(right){ return '<header class="top"><div class="wrap"><span class="mark">Arenna Makeup</span><div class="top-right">' + right + "</div></div></header>"; }
function sysNote(){
  if (S.slow) return '<p class="sysnote wrap">No pudimos conectar con los datos. Lo que ves puede estar desactualizado.</p>';
  return "";
}

function viewLogin(){
  const novia = S.loginTab === "novia"; let form;
  if (novia){
    form = '<form id="f-login-novia" class="stack" autocomplete="off">' +
      '<label class="f"><span>Usuario</span><input type="text" id="ln-user" name="usuario" autocapitalize="none" spellcheck="false" required></label>' +
      '<label class="f"><span>Contraseña</span><input type="password" id="ln-code" name="codigo" inputmode="numeric" spellcheck="false" required></label>' +
      '<p class="err" id="login-err"></p><button class="btn" type="submit">Entrar a mi portal</button>' +
      '<p class="hint">Tu usuario y tu contraseña te los entrega Arenna al reservar.</p></form>';
  } else if (S.ready && S.adminHash === null){
    form = '<p class="err">No pudimos conectar con los datos. Vuelve a abrir el portal en un momento.</p>';
  } else if (S.ready && S.adminHash === ""){
    form = '<form id="f-setup" class="stack"><p>Primera vez aquí. Crea la cuenta con la que entrarás a tu panel.</p>' +
      '<label class="f"><span>Correo</span><input type="email" id="su-mail" name="correo" autocomplete="email" required></label>' +
      '<label class="f"><span>Nueva clave</span><input type="password" id="su-a" name="a" minlength="6" autocomplete="new-password" required></label>' +
      '<label class="f"><span>Repite la clave</span><input type="password" id="su-b" name="b" minlength="6" autocomplete="new-password" required></label>' +
      '<p class="err" id="login-err"></p><button class="btn" type="submit">Crear cuenta y entrar</button></form>';
  } else {
    form = '<form id="f-login-admin" class="stack">' +
      '<label class="f"><span>Correo</span><input type="email" id="la-mail" name="correo" autocomplete="email" required></label>' +
      '<label class="f"><span>Clave</span><input type="password" id="la-pass" name="clave" autocomplete="current-password" required></label>' +
      '<p class="err" id="login-err"></p><button class="btn" type="submit">Entrar al panel</button>' +
      '<button type="button" class="link" style="align-self:flex-start" data-act="forgot">Olvidé mi clave</button></form>';
  }
  const side = novia
    ? '<p class="eyebrow">Portal de novias</p><h1 style="margin-top:16px">Tu día,<br><em>en detalle</em></h1><p class="lead">Aquí encuentras las fechas de tu prueba y de tu matrimonio, tu contrato y la ficha que nos ayuda a preparar tu piel y tu maquillaje.</p>'
    : '<p class="eyebrow">Panel de la maquilladora</p><h1 style="margin-top:16px">Mis novias,<br><em>en orden</em></h1><p class="lead">Fechas de boda y de prueba, fichas, contratos y tus notas privadas de cada novia.</p>';
  return '<div class="login admin"><aside class="login-side"><span class="mark">Arenna Makeup</span><div>' + side + '</div><p class="eyebrow">Maquillaje profesional</p></aside>' +
    '<main class="login-main"><div class="login-box"><p class="eyebrow">' + (novia ? "Acceso de novias" : "Acceso de la maquilladora") + '</p><h2 style="margin:10px 0 28px">' + (novia ? "Entra a <em>tu portal</em>" : "Entra a <em>tu panel</em>") + "</h2>" +
    form + "</div></main></div>";
}

function cdHTML(fecha){
  const dl = daysLeft(fecha);
  if (dl == null) return '<p class="cd-none">tbd</p>';
  if (dl < 0) return '<p class="cd-none">Ya pasó</p>';
  if (dl === 0) return '<p class="cd-none">Es hoy</p>';
  return '<div class="cd"><div><b>' + dl + "</b><span>" + (dl === 1 ? "día" : "días") + "</span></div></div>";
}
function cdBlock(fecha, hora){ return '<div data-cd data-f="' + esc(fecha || "") + '" data-h="' + esc(hora || "") + '">' + cdHTML(fecha, hora) + "</div>"; }
function fmtCard(fecha){ if (!fecha) return "Fecha por confirmar"; const d = new Date(fecha + "T12:00:00"); if (isNaN(d)) return "Fecha por confirmar"; return d.toLocaleDateString("es-PE", {weekday:"short", day:"numeric", month:"short", year:"numeric"}).replace(/\./g, ""); }
function when(fecha, hora, lugar){ let s = fmtCard(fecha); if (fecha && hora) s += " · " + fmtHora(hora); if (lugar) s += " · " + lugar; return s; }

function contractView(b){
  const c = b.contrato || {}; const has = c.total !== "" && c.total != null; const rows = [];
  if (b.servicio) rows.push(["Servicio", esc(b.servicio)]);
  if (has) rows.push(["Total", '<span class="num">' + money(c.total) + "</span>"]);
  if (c.adelanto !== "" && c.adelanto != null) rows.push(["Adelanto", '<span class="num">' + money(c.adelanto) + "</span>"]);
  if (has && c.adelanto !== "" && c.adelanto != null) rows.push(["Saldo", '<span class="num">' + money(Number(c.total) - Number(c.adelanto)) + "</span>"]);
  if (c.condiciones) rows.push(["Condiciones", esc(c.condiciones)]);
  let file = ""; const src = photoSrc(c.archivoId);
  if (src && c.archivoTipo === "pdf") file = '<p style="margin-top:18px"><a class="link" href="' + src + '" target="_blank" rel="noopener">Abrir contrato (PDF)</a></p>';
  else if (src) file = '<img class="contract-img" src="' + src + '" alt="Contrato firmado" style="margin-top:18px">';
  if (!rows.length && !file) return '<p class="muted">Tu contrato aparecerá aquí cuando Arenna lo cargue.</p>';
  return '<dl class="dl">' + rows.map(r => "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>").join("") + "</dl>" + file;
}
function photoTile(kind, label, v, help, n){
  const src = photoSrc(v);
  return '<div class="photo"><span class="eyebrow"><b class="n">' + n + '</b>' + label + '</span><div class="photo-frame' + (src ? " has" : "") + '">' +
    (src ? '<img src="' + src + '" alt="' + label + '">' : '<span class="ph">' + help + "</span>") + "</div>" +
    '<div class="row"><label class="btn ghost sm" for="file-' + kind + '">' + (src ? "Cambiar foto" : "Subir foto") + '</label>' +
    '<input class="file" type="file" id="file-' + kind + '" accept="image/*" data-file="' + kind + '">' +
    (src ? '<button type="button" class="link" data-act="del-photo" data-kind="' + kind + '">Quitar</button>' : "") + "</div></div>";
}
function pruebaFotos(b){ return (Array.isArray(b && b.pruebaFotos) ? b.pruebaFotos : []).filter(x => photoSrc(x.id)); }
function galleryGrid(b, editable){
  const fotos = pruebaFotos(b);
  if (!fotos.length) return "";
  return '<div class="gallery">' + fotos.map((x, i) => '<div class="g-item"><button type="button" class="g-open" data-act="lightbox" data-i="' + i + '" aria-label="Ver foto ' + (i + 1) + ' de ' + fotos.length + '"><img src="' + photoSrc(x.id) + '" alt="Foto ' + (i + 1) + ' de la prueba" loading="lazy"></button>' +
    (editable ? '<button type="button" class="g-del" data-act="ask-del-g" data-i="' + i + '" aria-label="Quitar foto ' + (i + 1) + '">×</button>' : "") + "</div>").join("") + "</div>";
}
function viewPortal(){
  const b = S.brides[S.sel]; if (!b) return "";
  const f = fichaOf(b); const pr = fichaProgress(b); const first = esc(String(b.nombre || "").trim().split(/\s+/)[0] || "");
  const right = S.preview ? '<button class="link" data-act="back-detail">Volver al panel</button>' : '<span class="small muted">' + esc(b.nombre) + '</span><button class="link" data-act="logout">Salir</button>';
  return (S.preview ? '<div class="banner"><div class="wrap"><span>Vista previa: así ve su portal ' + esc(b.nombre) + '.</span><button class="link" data-act="back-detail">Volver al panel</button></div></div>' : "") +
    topBar(right) + '<main class="wrap">' +
    '<section class="hero"><p class="eyebrow">Tu portal de novia</p><h1>Hola, <em>' + first + "</em></h1>" +
    '<div class="countdowns">' +
      '<article class="cd-card main">' + cdBlock(b.fechaBoda, b.horaBoda) + '<div class="cd-info"><p class="eyebrow">Tu matrimonio</p><p class="muted small cd-when">' + esc(when(b.fechaBoda, b.horaBoda, b.lugarBoda)) + "</p></div></article>" +
      '<article class="cd-card">' + cdBlock(b.fechaPrueba, b.horaPrueba) + '<div class="cd-info"><p class="eyebrow">Tu prueba de maquillaje</p><p class="muted small cd-when">' + esc(when(b.fechaPrueba, b.horaPrueba, b.lugarPrueba)) + "</p></div></article>" +
    "</div></section>" +
    (b.indicaciones ? '<section class="section"><p class="eyebrow" style="margin-bottom:14px">Indicaciones de Arenna</p><p class="note">' + esc(b.indicaciones) + "</p></section>" : "") +
    '<section class="section"><form id="f-ficha" data-track class="card"><div class="card-head"><div><p class="eyebrow">Para preparar tu piel y tu look</p><h2 style="margin-top:8px">Mi <em>ficha</em></h2></div>' +
      '<div class="stack" style="gap:8px;align-items:flex-end"><span class="pill ' + (pr.done === pr.total ? "ok" : "") + '">' + pr.done + " de " + pr.total + ' completos</span><div class="progress"><i style="width:' + (pr.done / pr.total * 100) + '%"></i></div></div></div>' +
      '<div class="stack" style="gap:26px">' +
      '<div class="grid2"><label class="f"><span><b class="n">01</b>Rutina de skincare · mañana</span><textarea id="fi-man" name="skincareManana" placeholder="Paso a paso: limpiador, sérum, hidratante, bloqueador…">' + esc(f.skincareManana) + "</textarea></label>" +
      '<label class="f"><span><b class="n">02</b>Rutina de skincare · noche</span><textarea id="fi-noc" name="skincareNoche" placeholder="Desmaquillante, limpiador, tratamiento, crema…">' + esc(f.skincareNoche) + "</textarea></label></div>" +
      '<div class="grid2"><label class="f"><span><b class="n">03</b>Qué sueles usar en el rostro</span><textarea id="fi-cara" name="productosCara" placeholder="Base, corrector, bloqueador, marcas que te funcionan o que te irritan…">' + esc(f.productosCara) + "</textarea></label>" +
      '<label class="f"><span><b class="n">04</b>Qué sueles usar en el cabello</span><textarea id="fi-pelo" name="productosPelo" placeholder="Shampoo, tratamientos, tinte, keratina, protector de calor…">' + esc(f.productosPelo) + "</textarea></label></div>" +
      '<div><div class="photos">' + photoTile("fotoRostro", "Foto de tu rostro", f.fotoRostro, "Rostro limpio, sin ningún producto, con luz natural", "05") + photoTile("fotoCabello", "Foto de tu cabello", f.fotoCabello, "Cabello suelto y limpio, sin ningún producto", "06") + "</div>" +
      '<p class="hint" style="margin-top:12px">Las fotos solo las ve Arenna. Se guardan al subirlas.</p></div>' +
      '<fieldset style="border:0;padding:0;margin:0" class="stack"><legend class="eyebrow" style="padding:0;margin-bottom:12px"><b class="n">07</b>¿Te harás algún arreglo estético antes de la boda?</legend>' +
        '<div class="chips"><label class="chip"><input type="radio" name="arreglos" id="fi-arr-si" value="si"' + (f.arreglos === "si" ? " checked" : "") + '><span>Sí</span></label>' +
        '<label class="chip"><input type="radio" name="arreglos" id="fi-arr-no" value="no"' + (f.arreglos === "no" ? " checked" : "") + '><span>No</span></label></div>' +
        '<div id="arr-more" class="stack"' + (f.arreglos === "si" ? "" : " hidden") + '><div class="chips">' +
          ARREGLOS.map((a, i) => '<label class="chip"><input type="checkbox" name="arreglosTipos" id="fi-at-' + i + '" value="' + esc(a) + '"' + (f.arreglosTipos.indexOf(a) >= 0 ? " checked" : "") + "><span>" + esc(a) + "</span></label>").join("") + "</div>" +
          '<label class="f"><span><b class="n">08</b>Cuéntanos qué y cuándo</span><textarea id="fi-arr-det" name="arreglosDetalle" placeholder="Ejemplo: botox en la frente, tres semanas antes de la boda.">' + esc(f.arreglosDetalle) + "</textarea></label></div>" +
      "</fieldset>" +
      '<div class="row"><button class="btn" type="submit">Guardar mi ficha</button>' + (f.actualizado ? '<span class="hint">Última vez guardada: ' + esc(new Date(f.actualizado).toLocaleString("es-PE", {dateStyle:"medium", timeStyle:"short"})) + "</span>" : "") + "</div>" +
      "</div></form></section>" +
    '<section class="section"><div class="card plain"><div class="card-head"><div><p class="eyebrow">Fotos de tu prueba</p><h2 style="margin-top:8px">Prueba de maquillaje <em>y peinado</em></h2></div>' + (pruebaFotos(b).length ? '<span class="pill">' + pruebaFotos(b).length + (pruebaFotos(b).length === 1 ? " foto" : " fotos") + "</span>" : "") + "</div>" +
      (pruebaFotos(b).length ? galleryGrid(b, false) + '<p class="hint" style="margin-top:14px">Toca una foto para verla en grande.</p>' : '<p class="muted">Después de tu prueba, aquí verás todas las fotos de tu maquillaje y peinado.</p>') + "</div></section>" +
    '<section class="section"><div class="card plain"><div class="card-head"><div><p class="eyebrow">Lo acordado</p><h2 style="margin-top:8px">Mi <em>contrato</em></h2></div></div>' + contractView(b) + "</div></section>" +
    "</main>" + sysNote();
}

function sortedBrides(){ return Object.keys(S.brides).map(id => Object.assign({id}, S.brides[id])).sort((a, b) => (a.fechaBoda || "9999").localeCompare(b.fechaBoda || "9999") || String(a.nombre).localeCompare(String(b.nombre))); }
function brideRow(b){
  const dl = daysLeft(b.fechaBoda); const dp = daysLeft(b.fechaPrueba); const pr = fichaProgress(b); const past = dl != null && dl < 0;
  const nw = hasNew(b);
  return '<button class="bride' + (past ? " past" : "") + (nw ? " new" : "") + '" data-act="open" data-id="' + esc(b.id) + '">' +
    '<span class="cell"><span class="name">' + esc(b.nombre) + '</span><span class="row" style="gap:6px">' + (nw ? '<span class="pill new">Novedades<span class="nd"> · ' + esc(fmtWhen(b.ultimoCambioNovia)) + "</span></span>" : "") + (b.ejemplo ? '<span class="pill">Ejemplo</span>' : "") + "</span></span>" +
    '<span class="cell"><span class="eyebrow">Boda</span><span>' + esc(fmtShort(b.fechaBoda)) + '</span><span class="pill ' + (dl != null && dl >= 0 && dl <= 14 ? "warn" : "") + '">' + leftLabel(dl) + "</span></span>" +
    '<span class="cell"><span class="eyebrow">Prueba</span><span>' + esc(fmtShort(b.fechaPrueba)) + "</span>" + (dp == null ? '<span class="pill warn">Por agendar</span>' : dp < 0 ? '<span class="pill ok">Realizada</span>' : '<span class="pill ' + (dp <= 7 ? "warn" : "") + '">' + leftLabel(dp) + "</span>") + "</span>" +
    '<span class="cell"><span class="eyebrow">Ficha</span><span class="pill ' + (pr.done === pr.total ? "ok" : "") + '">' + pr.done + "/" + pr.total + (pr.done === pr.total ? " completa" : "") + '</span><span class="progress"><i style="width:' + (pr.done / pr.total * 100) + '%"></i></span></span>' +
    '<span class="arrow" aria-hidden="true">→</span></button>';
}
function viewAdmin(){
  const all = sortedBrides(); const up = all.filter(b => { const d = daysLeft(b.fechaBoda); return d == null || d >= 0; }); const past = all.filter(b => { const d = daysLeft(b.fechaBoda); return d != null && d < 0; });
  const next = up.find(b => b.fechaBoda); const pruebas = up.filter(b => { const d = daysLeft(b.fechaPrueba); return d == null || d >= 0; }).length; const incompletas = up.filter(b => { const p = fichaProgress(b); return p.done < p.total; }).length;
  const stats = '<div class="stats">' +
    '<div class="stat"><span class="eyebrow">Novias por maquillar</span><b class="num">' + up.length + "</b><small>" + (past.length ? past.length + " ya realizadas" : "En agenda") + "</small></div>" +
    '<div class="stat"><span class="eyebrow">Próxima boda</span><b>' + (next ? esc(String(next.nombre).split(/\s+/)[0]) : "—") + "</b><small>" + (next ? esc(fmtShort(next.fechaBoda)) + " · " + leftLabel(daysLeft(next.fechaBoda)).toLowerCase() : "Sin fechas") + "</small></div>" +
    '<div class="stat"><span class="eyebrow">Pruebas pendientes</span><b class="num">' + pruebas + "</b><small>Por agendar o por hacer</small></div>" +
    '<div class="stat"><span class="eyebrow">Fichas incompletas</span><b class="num">' + incompletas + "</b><small>Les falta completar datos</small></div></div>";
  const news = all.filter(hasNew);
  const bellIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  const bell = '<div class="bell-wrap"><button class="bell' + (news.length ? " has" : "") + '" data-act="bell" aria-expanded="' + !!S.bellOpen + '" aria-label="Novedades' + (news.length ? ": " + news.length : "") + '">' + bellIcon + (news.length ? '<span class="bell-count">' + news.length + "</span>" : "") + "</button>" +
    (S.bellOpen ? '<div class="bell-menu" role="menu"><p class="eyebrow" style="padding:14px 16px 8px">Novedades</p>' +
      (news.length ? news.map(b => '<button class="bell-item" role="menuitem" data-act="open" data-id="' + esc(b.id) + '"><span>' + esc(b.nombre) + ' actualizó su ficha</span><span class="hint">' + esc(fmtWhen(b.ultimoCambioNovia)) + "</span></button>").join("") : '<p class="hint" style="padding:4px 16px 16px">No hay cambios nuevos de las novias.</p>') +
    "</div>" : "") + "</div>";
  let list;
  if (!all.length) list = '<div class="empty"><h3>Aún no hay novias</h3><p class="muted" style="margin:10px 0 22px">Crea el primer perfil para darle su acceso.</p><button class="btn" data-act="new">Nueva novia</button></div>';
  else list = '<div class="list">' + up.map(brideRow).join("") + (past.length ? '<p class="eyebrow list-label">Bodas realizadas</p>' + past.map(brideRow).join("") : "") + "</div>";
  return topBar(adminRight()) +
    '<main class="wrap"><div class="page-head"><div><p class="eyebrow">Agenda</p><h1 style="margin-top:10px">Mis <em>novias</em></h1></div><div class="row" style="gap:12px">' + bell + '<button class="btn" data-act="new">Nueva novia</button></div></div>' + stats + list + "</main>" + sysNote();
}

function historyCard(b){
  const h = Array.isArray(b.historial) ? b.historial : []; const seen = S.prevSeen[S.sel] != null ? S.prevSeen[S.sel] : (b.vistoAdmin || "");
  const nNew = h.filter(e => e.autor === "novia" && e.t > seen).length;
  const rows = h.map(e => {
    const isNew = e.autor === "novia" && e.t > seen;
    return '<li class="hist' + (isNew ? " is-new" : "") + '"><div class="hist-top"><span><b class="n">' + esc(e.n) + "</b>" + esc(e.label) + '</span><span class="row" style="gap:6px">' + (isNew ? '<span class="pill new">Nuevo</span>' : "") + '<span class="pill">' + (e.autor === "arenna" ? "Arenna" : "Novia") + "</span></span></div>" +
      '<p class="hint">' + esc(fmtWhen(e.t)) + "</p>" +
      (e.antes ? '<p class="hist-old"><span class="eyebrow">Antes</span> ' + esc(e.antes) + "</p>" : "") +
      '<p class="hist-new"><span class="eyebrow">' + (e.campo === "fotoRostro" || e.campo === "fotoCabello" ? "Cambio" : "Ahora") + "</span> " + (e.despues ? esc(e.despues) : '<span class="muted">Lo dejó vacío</span>') + "</p></li>";
  }).join("");
  return '<div class="card plain"><div class="card-head"><div><p class="eyebrow">Lo que cambió la novia en su ficha</p><h3 style="margin-top:6px">Historial de cambios</h3></div>' + (nNew ? '<span class="pill new">' + nNew + (nNew === 1 ? " nuevo" : " nuevos") + "</span>" : "") + "</div>" +
    (rows ? '<ul class="hist-list">' + rows + "</ul>" : '<p class="muted">Aún no hay cambios. Cada vez que la novia guarde algo distinto en su ficha, aparecerá aquí con fecha y hora.</p>') + "</div>";
}
function viewDetail(){
  const b = S.brides[S.sel]; if (!b) return ""; const f = fichaOf(b); const c = b.contrato || {}; const pr = fichaProgress(b);
  const src1 = photoSrc(f.fotoRostro), src2 = photoSrc(f.fotoCabello); const csrc = photoSrc(c.archivoId);
  const v = (x) => x && String(x).trim() ? esc(x) : '<span class="muted">Sin completar</span>';
  const seenAt = S.prevSeen[S.sel] != null ? S.prevSeen[S.sel] : (b.vistoAdmin || "");
  const changed = {}; (Array.isArray(b.historial) ? b.historial : []).forEach(e => { if (e.autor === "novia" && e.t > seenAt) changed[e.campo] = 1; });
  const tag = k => changed[k] ? ' <span class="pill new sm">Nuevo</span>' : "";
  const arr = f.arreglos === "si" ? "Sí" + (f.arreglosTipos.length ? ": " + esc(f.arreglosTipos.join(", ")) : "") + (f.arreglosDetalle ? "\n" + esc(f.arreglosDetalle) : "") : f.arreglos === "no" ? "No" : '<span class="muted">Sin completar</span>';
  const privLoaded = S.priv[S.sel] != null;
  return topBar(adminRight()) +
    '<main class="wrap"><button class="link back" data-act="list">← Todas las novias</button>' +
    '<div class="detail-head"><div><p class="eyebrow">Boda · ' + esc(fmtDate(b.fechaBoda)) + '</p><h1 style="margin-top:10px">' + esc(b.nombre) + '</h1></div><div class="row"><span class="pill dark">' + leftLabel(daysLeft(b.fechaBoda)) + '</span><button class="btn ghost sm" data-act="preview">Ver como novia</button></div></div>' +
    '<div class="cols"><div class="stack" style="gap:24px">' +
      '<form id="f-evento" data-track class="card"><div class="card-head"><div><p class="eyebrow">Lo ve la novia en su portal</p><h3 style="margin-top:6px">Datos del evento</h3></div></div><div class="stack">' +
        '<label class="f"><span>Nombre</span><input type="text" id="ev-nombre" name="nombre" value="' + esc(b.nombre) + '" required></label>' +
        '<div class="grid2"><label class="f"><span>Fecha del matrimonio</span><input type="date" id="ev-fb" name="fechaBoda" value="' + esc(b.fechaBoda) + '"></label><label class="f"><span>Hora</span><input type="time" id="ev-hb" name="horaBoda" value="' + esc(b.horaBoda) + '"></label></div>' +
        '<label class="f"><span>Lugar del matrimonio</span><input type="text" id="ev-lb" name="lugarBoda" value="' + esc(b.lugarBoda) + '"></label>' +
        '<div class="grid2"><div class="f"><label class="f" for="ev-fp"><span>Fecha de la prueba</span></label><input type="date" id="ev-fp" name="fechaPrueba" value="' + esc(b.fechaPrueba) + '"' + (b.fechaPrueba ? "" : " disabled") + '><label class="check" for="ev-fp-later"><input type="checkbox" id="ev-fp-later" name="pruebaLuego"' + (b.fechaPrueba ? "" : " checked") + '> Por confirmar</label></div><label class="f"><span>Hora</span><input type="time" id="ev-hp" name="horaPrueba" value="' + esc(b.horaPrueba) + '"></label></div>' +
        '<label class="f"><span>Lugar de la prueba</span><input type="text" id="ev-lp" name="lugarPrueba" value="' + esc(b.lugarPrueba) + '"></label>' +
        '<label class="f"><span>Servicio contratado</span><input type="text" id="ev-serv" name="servicio" value="' + esc(b.servicio) + '" placeholder="Prueba + maquillaje del día + kit de retoque"></label>' +
        '<label class="f"><span>Indicaciones para la novia</span><textarea id="ev-ind" name="indicaciones" placeholder="Cómo llegar a la prueba, qué traer, cuidados previos…">' + esc(b.indicaciones) + "</textarea></label>" +
        '<p class="eyebrow" style="margin-top:8px;padding-top:18px;border-top:1px solid var(--line)">Contrato</p>' +
        '<div class="grid2"><label class="f"><span>Total (US$)</span><input type="number" id="ev-tot" name="total" min="0" step="0.01" value="' + esc(c.total) + '"></label><label class="f"><span>Adelanto (US$)</span><input type="number" id="ev-ade" name="adelanto" min="0" step="0.01" value="' + esc(c.adelanto) + '"></label></div>' +
        '<label class="f"><span>Condiciones</span><textarea id="ev-cond" name="condiciones" placeholder="Fechas de pago, política de cambios, traslados…">' + esc(c.condiciones) + "</textarea></label>" +
        '<div class="row"><label class="btn ghost sm" for="file-contrato">' + (csrc ? "Reemplazar archivo" : "Adjuntar contrato") + '</label><input class="file" type="file" id="file-contrato" accept="image/*,application/pdf" data-file="contrato">' +
          (csrc ? '<a class="link" href="' + csrc + '" target="_blank" rel="noopener">' + (c.archivoTipo === "pdf" ? "Ver PDF" : "Ver imagen") + '</a><button type="button" class="link" data-act="del-contrato">Quitar</button>' : '<span class="hint">Imagen o PDF del contrato firmado.</span>') + "</div>" +
        '<div class="row" style="margin-top:6px"><button class="btn" type="submit">Guardar cambios</button></div>' +
      "</div></form>" +
      '<div class="card"><div class="card-head"><div><p class="eyebrow">Usuario y contraseña</p><h3 style="margin-top:6px">Acceso</h3></div></div><dl class="dl"><dt>Usuario</dt><dd>' + esc(b.usuario) + "</dd><dt>Contraseña</dt><dd>" + (passOf(b) ? esc(passOf(b)) + ' <span class="muted">· fecha del matrimonio</span>' : '<span class="muted">Se activa cuando pongas la fecha del matrimonio.</span>') + "</dd></dl>" +
        '<div class="row" style="margin-top:22px">' + (passOf(b) ? '<button class="btn ghost sm" data-act="show-access">Copiar acceso</button>' : "") + '<button class="btn danger sm" data-act="ask-delete">Eliminar novia</button></div></div>' +
    '</div><div class="stack" style="gap:24px">' +
      '<form id="f-priv" data-track class="card private"><div class="card-head"><div><p class="eyebrow">Solo las ves tú</p><h3 style="margin-top:6px">Notas privadas</h3></div><span class="pill dark">Privado</span></div>' +
        '<div class="stack"><label class="f"><span>Notas</span><textarea id="pv-notas" name="notas" style="min-height:150px" placeholder="Tonos usados en la prueba, observaciones de piel, pendientes…"' + (privLoaded ? "" : " disabled") + ">" + esc(!privLoaded ? "Cargando…" : S.pvDirty ? S.privDraft : S.priv[S.sel]) + '</textarea></label><div class="row"><button class="btn" type="submit"' + (privLoaded ? "" : " disabled") + ">Guardar notas</button><span class=\"hint\">No aparecen en el portal de la novia.</span></div></div></form>" +
      '<div class="card plain"><div class="card-head"><div><p class="eyebrow">Completado por la novia</p><h3 style="margin-top:6px">Ficha</h3></div><span class="pill ' + (pr.done === pr.total ? "ok" : "") + '">' + pr.done + "/" + pr.total + "</span></div>" +
        '<div class="thumbs" style="margin-bottom:22px"><div class="thumb' + (src1 ? " has" : "") + '">' + (src1 ? '<a href="' + src1 + '" target="_blank" rel="noopener" style="display:block;width:100%;height:100%"><img src="' + src1 + '" alt="Rostro sin producto"></a>' : "05 · Sin foto de rostro") + (changed.fotoRostro ? '<span class="pill new thumb-tag">Nueva</span>' : "") + '</div><div class="thumb' + (src2 ? " has" : "") + '">' + (src2 ? '<a href="' + src2 + '" target="_blank" rel="noopener" style="display:block;width:100%;height:100%"><img src="' + src2 + '" alt="Cabello sin producto"></a>' : "06 · Sin foto de cabello") + (changed.fotoCabello ? '<span class="pill new thumb-tag">Nueva</span>' : "") + "</div></div>" +
        '<dl class="dl"><dt><b class="n">01</b>Skincare mañana</dt><dd>' + v(f.skincareManana) + tag("skincareManana") + "</dd><dt><b class=\"n\">02</b>Skincare noche</dt><dd>" + v(f.skincareNoche) + tag("skincareNoche") + "</dd><dt><b class=\"n\">03</b>Usa en el rostro</dt><dd>" + v(f.productosCara) + tag("productosCara") + "</dd><dt><b class=\"n\">04</b>Usa en el cabello</dt><dd>" + v(f.productosPelo) + tag("productosPelo") + "</dd><dt><b class=\"n\">07</b>Arreglos estéticos</dt><dd>" + arr + ((changed.arreglos || changed.arreglosDetalle) ? tag(changed.arreglos ? "arreglos" : "arreglosDetalle") : "") + "</dd>" +
        (f.actualizado ? "<dt>Actualizada</dt><dd>" + esc(new Date(f.actualizado).toLocaleString("es-PE", {dateStyle:"medium", timeStyle:"short"})) + "</dd>" : "") + "</dl></div>" +
      historyCard(b) +
    "</div></div>" +
    '<section class="section" style="padding-top:24px"><div class="card"><div class="card-head"><div><p class="eyebrow">Lo ve la novia en su portal</p><h3 style="margin-top:6px">Prueba de maquillaje y peinado</h3></div>' +
      '<div class="row">' + (pruebaFotos(b).length ? '<span class="pill">' + pruebaFotos(b).length + (pruebaFotos(b).length === 1 ? " foto" : " fotos") + "</span>" : "") + '<label class="btn sm" for="file-galeria">Subir fotos</label><input class="file" type="file" id="file-galeria" accept="image/*" multiple data-gallery></div></div>' +
      (pruebaFotos(b).length ? galleryGrid(b, true) : '<p class="muted">Aún no hay fotos. Sube todas las fotos del día de la prueba: puedes elegir varias a la vez.</p>') +
    "</div></section>" +
    "</main>" + sysNote();
}

function render(){
  const app = $("#app"); const y = window.scrollY; const pn = $("#pv-notas"); if (S.pvDirty && pn) S.privDraft = pn.value;
  app.innerHTML = S.view === "lock" ? viewLock() : S.view === "boot" ? '<div class="boot"><span class="mark">Arenna Makeup</span></div>' : S.view === "admin" ? viewAdmin() : S.view === "detail" ? viewDetail() : S.view === "portal" ? viewPortal() : viewLogin();
  window.scrollTo(0, y);
}
function go(view, top){ S.view = view; S.dirty = false; S.pvDirty = false; render(); if (top !== false) window.scrollTo(0, 0); }
setInterval(() => { document.querySelectorAll("[data-cd]").forEach(el => { el.innerHTML = cdHTML(el.dataset.f, el.dataset.h); }); }, 60000);

/* ---------- modales ---------- */
function openModal(html){ $("#modal-root").innerHTML = '<div class="overlay" data-act="overlay"><div class="modal" role="dialog" aria-modal="true">' + html + "</div></div>"; const f = $("#modal-root input, #modal-root button"); if (f) f.focus(); }
function renderLightbox(){
  const fotos = pruebaFotos(S.brides[S.sel]); if (!fotos.length) return closeModal(); const i = Math.min(S.lbIdx || 0, fotos.length - 1); const src = photoSrc(fotos[i].id);
  $("#modal-root").innerHTML = '<div class="overlay lb" data-act="overlay"><div class="lb-box" role="dialog" aria-modal="true" aria-label="Foto ' + (i + 1) + ' de ' + fotos.length + '">' +
    '<img src="' + src + '" alt="Foto ' + (i + 1) + ' de la prueba">' +
    '<div class="lb-bar"><button class="lb-btn" data-act="lb-prev" aria-label="Foto anterior"' + (fotos.length < 2 ? " hidden" : "") + '>‹</button><span class="num">' + (i + 1) + " / " + fotos.length + '</span><a class="link lb-link" href="' + src + '" target="_blank" rel="noopener">Tamaño completo</a><button class="lb-btn" data-act="lb-next" aria-label="Foto siguiente"' + (fotos.length < 2 ? " hidden" : "") + '>›</button><button class="lb-btn" data-act="close" aria-label="Cerrar">×</button></div></div></div>';
}
function closeModal(){ $("#modal-root").innerHTML = ""; }
function accessModal(b, isNew){
  const pw = passOf(b);
  const body = pw
    ? '<div><p class="eyebrow" style="margin-bottom:6px">Contraseña</p><div class="code">' + esc(pw) + '</div><p class="hint" style="margin-top:6px">Es la fecha del matrimonio (día, mes y año). Si cambias la fecha, la contraseña cambia también.</p></div>'
    : '<p class="hint">Aún no tiene contraseña: se crea sola cuando pongas la fecha del matrimonio en su perfil.</p>';
  openModal("<h3>" + (isNew ? "Perfil creado" : "Acceso de " + esc(b.nombre)) + '</h3><p class="muted" style="margin-bottom:20px">Comparte estos datos con ' + esc(b.nombre) + '.</p>' +
    '<div class="stack"><div><p class="eyebrow" style="margin-bottom:6px">Usuario</p><div class="code">' + esc(b.usuario) + "</div></div>" + body +
    '<div class="row">' + (pw ? '<button class="btn" data-act="copy" data-text="' + esc("Portal de novias Arenna\nUsuario: " + b.usuario + "\nContraseña: " + pw) + '">Copiar acceso</button>' : "") + '<button class="btn ghost" data-act="close">Listo</button></div></div>');
}

/* ---------- lectura de formularios ---------- */
function readFicha(){
  const fm = $("#f-ficha"); const b = S.brides[S.sel]; const f = fichaOf(b); if (!fm) return f;
  const fd = new FormData(fm);
  f.skincareManana = String(fd.get("skincareManana") || ""); f.skincareNoche = String(fd.get("skincareNoche") || "");
  f.productosCara = String(fd.get("productosCara") || ""); f.productosPelo = String(fd.get("productosPelo") || "");
  f.arreglos = String(fd.get("arreglos") || ""); f.arreglosTipos = f.arreglos === "si" ? fd.getAll("arreglosTipos").map(String) : [];
  f.arreglosDetalle = f.arreglos === "si" ? String(fd.get("arreglosDetalle") || "") : "";
  f.actualizado = new Date().toISOString(); return f;
}
function readEvento(){
  const fm = $("#f-evento"); if (!fm) return {}; const fd = new FormData(fm); const g = k => String(fd.get(k) || "").trim(); const n = k => { const x = g(k); return x === "" || isNaN(Number(x)) ? "" : Number(x); };
  return {nombre:g("nombre"), fechaBoda:g("fechaBoda"), horaBoda:g("horaBoda"), lugarBoda:g("lugarBoda"), fechaPrueba:fd.get("pruebaLuego") ? "" : g("fechaPrueba"), horaPrueba:g("horaPrueba"), lugarPrueba:g("lugarPrueba"), servicio:g("servicio"), indicaciones:g("indicaciones"), contrato:{total:n("total"), adelanto:n("adelanto"), condiciones:g("condiciones")}};
}
async function guard(p, okMsg){ try { await p; if (okMsg) toast(okMsg); return true; } catch (e) { toast("No se pudo guardar. Revisa tu conexión e inténtalo otra vez."); return false; } }

/* ---------- acciones ---------- */
const acts = {
  "bio-menu"(){
    const on = auth.currentUser && bioFor(auth.currentUser.uid); const n = bioName();
    openModal("<h3>" + n + '</h3><p class="muted" style="margin-bottom:22px">' + (on
      ? "Está activo en este dispositivo. Cada vez que abras el panel te pedirá " + n + " antes de mostrar tus novias."
      : "Actívalo para abrir el panel con " + n + " en este dispositivo, sin escribir tu clave cada vez.") + '</p><div class="row">' +
      (on ? '<button class="btn ghost" data-act="bio-off">Desactivar</button>' : '<button class="btn" data-act="bio-on">Activar ' + n + "</button>") +
      '<button class="btn ghost" data-act="close">' + (on ? "Listo" : "Ahora no") + "</button></div>");
  },
  async "bio-on"(el){
    el.disabled = true;
    try { await bioRegister(); closeModal(); render(); toast(bioName() + " activado en este dispositivo."); }
    catch (e) { el.disabled = false; toast(e && e.name === "NotAllowedError" ? "Se canceló. Puedes activarlo cuando quieras." : "Este dispositivo no permitió activar " + bioName() + "."); }
  },
  "bio-off"(){ try { localStorage.removeItem(BIO); } catch (e) {} closeModal(); render(); toast(bioName() + " desactivado en este dispositivo."); },
  "bio-lock"(){ bioSetUnlocked(false); S.pendingUser = auth.currentUser; stopListening(); S.session = null; S.sel = null; S.view = "lock"; closeModal(); render(); window.scrollTo(0, 0); },
  async "bio-unlock"(el){
    el.disabled = true; const err = $("#login-err"); if (err) err.textContent = "";
    try { await fbReady; await bioVerify(); bioSetUnlocked(true); const u = S.pendingUser || auth.currentUser; S.pendingUser = null; if (u) enterAs(u); else { S.view = "login"; render(); } }
    catch (e) { el.disabled = false; if (err) err.textContent = "No se pudo verificar. Inténtalo otra vez o entra con tu correo y clave."; }
  },
  "bio-password"(){ S.pendingUser = null; bioSetUnlocked(false); S.view = "login"; render(); signOut(auth).catch(() => {}); },
  async forgot(){
    try { await fbReady; } catch (e) { return; }
    const m = $("#la-mail"); const mail = m && m.value.trim();
    if (!mail){ $("#login-err").textContent = "Escribe tu correo y vuelve a tocar «Olvidé mi clave»."; return; }
    try { await sendPasswordResetEmail(auth, mail); toast("Te enviamos un correo para cambiar tu clave."); } catch (e) { $("#login-err").textContent = "No pudimos enviar el correo. Revisa que esté bien escrito."; }
  },
  logout(){ logout(); },
  list(){ if (S.sel) delete S.prevSeen[S.sel]; S.sel = null; go("admin"); },
  open(el){
    S.bellOpen = false;
    const id = el.dataset.id; const b = S.brides[id]; S.sel = id;
    if (!(id in S.prevSeen)) S.prevSeen[id] = (b && b.vistoAdmin) || "";
    if (hasNew(b)) store.patchBride(id, {vistoAdmin:new Date().toISOString()}).catch(() => {});
    go("detail"); store.getPriv(S.sel).then(() => { if (S.view === "detail" && !S.dirty && !S.pvDirty) render(); }); },
  preview(){ S.preview = true; go("portal"); },
  "back-detail"(){ S.preview = false; go("detail"); },
  overlay(el, e){ if (e.target === el) closeModal(); },
  close(){ closeModal(); },
  async copy(el){ try { await navigator.clipboard.writeText(el.dataset.text); toast("Acceso copiado."); } catch (e) { toast("No se pudo copiar. Selecciona el texto y cópialo a mano."); } },
  "new"(){
    openModal('<h3>Nueva novia</h3><p class="muted" style="margin-bottom:20px">Se crea su perfil. Su contraseña será la fecha del matrimonio.</p><form id="f-new" class="stack" autocomplete="off">' +
      '<label class="f"><span>Nombre y apellido</span><input type="text" id="nw-nombre" name="nombre" required></label>' +
      '<label class="f"><span>Usuario para entrar</span><input type="text" id="nw-user" name="usuario" autocapitalize="none" spellcheck="false" required></label>' +
      '<div class="grid2"><label class="f"><span>Fecha del matrimonio</span><input type="date" id="nw-fb" name="fechaBoda"></label><div class="f"><label class="f" for="nw-fp"><span>Fecha de la prueba</span></label><input type="date" id="nw-fp" name="fechaPrueba"><label class="check" for="nw-fp-later"><input type="checkbox" id="nw-fp-later" name="pruebaLuego"> La agrego después</label></div></div>' +
      '<p class="err" id="new-err"></p><div class="row"><button class="btn" type="submit">Crear perfil</button><button class="btn ghost" type="button" data-act="close">Cancelar</button></div></form>');
  },
  bell(){ S.bellOpen = !S.bellOpen; render(); },
  "show-access"(){ const b = S.brides[S.sel]; if (b) accessModal(b, false); },
  "ask-delete"(){
    const b = S.brides[S.sel]; if (!b) return;
    openModal("<h3>¿Eliminar a " + esc(b.nombre) + '?</h3><p class="muted" style="margin-bottom:22px">Se borran su acceso, su ficha, sus fotos, su contrato y tus notas privadas. No se puede deshacer.</p><div class="row"><button class="btn solid-danger" data-act="do-delete">Eliminar</button><button class="btn ghost" data-act="close">Cancelar</button></div>');
  },
  async "do-delete"(el){
    const id = S.sel; const name = S.brides[id] && S.brides[id].nombre; el.disabled = true;
    try { await store.deleteBride(id); closeModal(); S.sel = null; go("admin"); toast("Se eliminó a " + name + "."); } catch (e) { closeModal(); toast("No se pudo eliminar. Inténtalo otra vez."); }
  },
  async "del-photo"(el){
    const kind = el.dataset.kind; const id = S.sel; const f = readFicha(); const old = f[kind]; f[kind] = "";
    if (await guard(store.patchBride(id, Object.assign({ficha:f}, historyPatch(S.brides[id], f))), "Foto quitada.")) { store.dropAsset(old); S.dirty = false; render(); }
  },
  lightbox(el){ S.lbIdx = Number(el.dataset.i) || 0; renderLightbox(); },
  "lb-prev"(){ const n = pruebaFotos(S.brides[S.sel]).length; if (n) { S.lbIdx = (S.lbIdx - 1 + n) % n; renderLightbox(); } },
  "lb-next"(){ const n = pruebaFotos(S.brides[S.sel]).length; if (n) { S.lbIdx = (S.lbIdx + 1) % n; renderLightbox(); } },
  "ask-del-g"(el){
    const i = Number(el.dataset.i); const x = pruebaFotos(S.brides[S.sel])[i]; if (!x) return;
    openModal('<h3>¿Quitar esta foto?</h3><img src="' + photoSrc(x.id) + '" alt="" style="max-height:220px;border-radius:4px;margin:12px 0 18px"><p class="muted" style="margin-bottom:22px">La novia dejará de verla en su portal.</p><div class="row"><button class="btn solid-danger" data-act="do-del-g" data-id="' + esc(x.id) + '">Quitar foto</button><button class="btn ghost" data-act="close">Cancelar</button></div>');
  },
  async "do-del-g"(el){
    const id = S.sel; const fid = el.dataset.id; const b = S.brides[id]; if (!b) return;
    const list = (Array.isArray(b.pruebaFotos) ? b.pruebaFotos : []).filter(x => x.id !== fid);
    closeModal();
    if (await guard(store.patchBride(id, {pruebaFotos:list}), "Foto quitada.")) { store.dropAsset(fid); if (!S.dirty && !S.pvDirty) render(); }
  },
  async "del-contrato"(){
    const id = S.sel; const b = S.brides[id]; const old = b.contrato && b.contrato.archivoId; const p = readEvento(); p.contrato.archivoId = ""; p.contrato.archivoTipo = "";
    if (!p.nombre) p.nombre = b.nombre;
    if (await guard(store.patchBride(id, p), "Archivo quitado.")) { store.dropAsset(old); S.dirty = false; render(); }
  }
};

const forms = {
  async "f-login-novia"(fm){
    const err = $("#login-err"); const u = slug(fm.usuario.value); const code = String(fm.codigo.value || "").replace(/\D/g, "");
    if (!u || code.length < 6){ err.textContent = "Usuario o contraseña incorrectos."; return; }
    const btn = fm.querySelector("button[type=submit]"); btn.disabled = true; err.textContent = "";
    try { await signInWithEmailAndPassword(auth, emailOf(u), code); }
    catch (e) { err.textContent = e && e.code === "auth/too-many-requests" ? "Demasiados intentos. Espera unos minutos e inténtalo otra vez." : "Usuario o contraseña incorrectos."; btn.disabled = false; }
  },
  async "f-login-admin"(fm){
    const err = $("#login-err"); const btn = fm.querySelector("button[type=submit]"); btn.disabled = true; err.textContent = "";
    bioSetUnlocked(true);
    try { await signInWithEmailAndPassword(auth, fm.correo.value.trim(), fm.clave.value); }
    catch (e) { bioSetUnlocked(false); err.textContent = e && e.code === "auth/too-many-requests" ? "Demasiados intentos. Espera unos minutos e inténtalo otra vez." : "Correo o clave incorrectos."; btn.disabled = false; }
  },
  async "f-setup"(fm){
    const err = $("#login-err"); if (fm.a.value.length < 6){ err.textContent = "Usa al menos 6 caracteres."; return; }
    if (fm.a.value !== fm.b.value){ err.textContent = "Las dos claves no coinciden."; return; }
    const btn = fm.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      S.settingUp = true;
      const c = await createUserWithEmailAndPassword(auth, fm.correo.value.trim(), fm.a.value);
      await setDoc(doc(fdb, "config", "admin"), {uid:c.user.uid}); S.adminHash = c.user.uid; S.settingUp = false; enterAs(c.user);
    } catch (e) {
      S.settingUp = false; btn.disabled = false;
      err.textContent = e && e.code === "auth/email-already-in-use" ? "Ese correo ya tiene una cuenta. Entra con tu clave." : e && e.code === "auth/invalid-email" ? "Ese correo no es válido." : "No se pudo crear la cuenta. Inténtalo otra vez.";
    }
  },
  async "f-new"(fm){
    const err = $("#new-err"); const nombre = fm.nombre.value.trim(); const usuario = slug(fm.usuario.value);
    if (!nombre || !usuario){ err.textContent = "Completa el nombre y el usuario."; return; }
    if (Object.keys(S.brides).some(k => S.brides[k].usuario === usuario)){ err.textContent = "Ese usuario ya existe. Elige otro."; return; }
    const id = newId(); const btn = fm.querySelector("button[type=submit]"); btn.disabled = true;
    let uid = ""; const fb = fm.fechaBoda.value || "";
    if (fb){ try { uid = await cuentas.crear(usuario, fb); } catch (e) { btn.disabled = false; err.textContent = e && e.code === "auth/email-already-in-use" ? "Ese usuario ya existe. Elige otro." : "No se pudo crear el acceso. Inténtalo otra vez."; return; } }
    const b = {uid, claveFecha: uid ? fb : "", nombre, usuario, fechaBoda:fm.fechaBoda.value || "", horaBoda:"", lugarBoda:"", fechaPrueba:fm.pruebaLuego.checked ? "" : (fm.fechaPrueba.value || ""), horaPrueba:"", lugarPrueba:"", servicio:"", indicaciones:"", contrato:{total:"", adelanto:"", condiciones:"", archivoId:"", archivoTipo:""}, ficha:emptyFicha(), creado:new Date().toISOString()};
    if (await guard(store.createBride(id, b))) { accessModal(b, true); if (S.view === "admin") render(); } else btn.disabled = false;
  },
  async "f-ficha"(){
    const f = readFicha(); const h = historyPatch(S.brides[S.sel], f);
    if (await guard(store.patchBride(S.sel, Object.assign({ficha:f}, h)), h.historial ? "Ficha guardada." : "No hubo cambios que guardar.")) { S.dirty = false; render(); }
  },
  async "f-evento"(){
    const p = readEvento(); if (!p.nombre){ toast("El nombre no puede quedar vacío."); return; }
    const b = S.brides[S.sel]; let msg = "Cambios guardados.";
    try {
      if (p.fechaBoda && b.uid && p.fechaBoda !== b.claveFecha){ await cuentas.cambiar(b, p.fechaBoda); p.claveFecha = p.fechaBoda; msg = "Cambios guardados. La contraseña ahora es " + fechaPass(p.fechaBoda) + "."; }
      else if (p.fechaBoda && !b.uid){ p.uid = await cuentas.crear(b.usuario, p.fechaBoda); p.claveFecha = p.fechaBoda; msg = "Cambios guardados. Ya tiene acceso: contraseña " + fechaPass(p.fechaBoda) + "."; }
    } catch (e) { toast(e && e.code === "auth/email-already-in-use" ? "Su usuario ya tiene otra cuenta. Crea la novia con otro usuario." : "No se pudo actualizar su contraseña. Inténtalo otra vez."); return; }
    if (await guard(store.patchBride(S.sel, p), msg)) { S.dirty = false; render(); }
  },
  async "f-priv"(fm){
    if (await guard(store.setPriv(S.sel, fm.notas.value), "Notas privadas guardadas.")) { S.pvDirty = false; }
  }
};

async function onGallery(input){
  const files = Array.from(input.files || []).filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|gif)$/i.test(f.name)); input.value = ""; if (!files.length) return; const id = S.sel;
  S.busy = true; const added = []; let fails = 0;
  for (let i = 0; i < files.length; i++){
    toast("Subiendo foto " + (i + 1) + " de " + files.length + "…");
    try { added.push({id: await store.saveImage(files[i], "prueba"), t: new Date().toISOString()}); } catch (e) { fails++; }
  }
  if (added.length){
    const b = S.brides[id]; const list = (Array.isArray(b && b.pruebaFotos) ? b.pruebaFotos : []).concat(added);
    try { await store.patchBride(id, {pruebaFotos:list}); toast(added.length === 1 ? "Foto subida." : added.length + " fotos subidas." + (fails ? " " + fails + " no se pudieron subir." : "")); }
    catch (e) { toast("No se pudieron guardar las fotos. Inténtalo otra vez."); added.forEach(x => store.dropAsset(x.id)); }
  } else toast("No se pudo subir ninguna foto. Prueba con JPG o PNG.");
  S.busy = false; render();
}
async function onFile(input){
  const kind = input.dataset.file; const file = input.files && input.files[0]; input.value = ""; if (!file) return; const id = S.sel;
  if (file.size > 20 * 1024 * 1024){ toast("El archivo pesa más de 20 MB. Usa uno más liviano."); return; }
  S.busy = true; toast("Subiendo…");
  try {
    if (kind === "contrato"){
      const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name); const b = S.brides[id]; const old = b.contrato && b.contrato.archivoId;
      const ref = pdf ? await store.savePdf(file) : await store.saveImage(file, "contrato");
      const p = readEvento(); if (!p.nombre) p.nombre = b.nombre; p.contrato.archivoId = ref; p.contrato.archivoTipo = pdf ? "pdf" : "img";
      await store.patchBride(id, p); store.dropAsset(old); toast("Contrato adjuntado.");
    } else {
      const f = readFicha(); const old = f[kind]; f[kind] = await store.saveImage(file, kind === "fotoRostro" ? "rostro" : "cabello");
      await store.patchBride(id, Object.assign({ficha:f}, historyPatch(S.brides[id], f))); store.dropAsset(old); toast("Foto guardada.");
    }
    S.dirty = false;
  } catch (e) {
    toast(e && e.message === "pdfgrande" ? "El PDF pesa más de 700 KB. Súbelo como foto o usa un PDF más liviano." : e && e.message === "grande" ? "La imagen es demasiado pesada. Prueba con otra." : e && e.message === "img" ? "No pudimos leer esa foto. Prueba con un JPG o PNG." : "No se pudo subir el archivo. Inténtalo otra vez.");
  }
  S.busy = false; render();
}

document.addEventListener("click", e => { if (S.bellOpen && !e.target.closest(".bell-wrap")) { S.bellOpen = false; render(); } });
document.addEventListener("click", e => { const a = e.target.closest('a[href^="data:"]'); if (a){ e.preventDefault(); openFoto(a.getAttribute("href")); } });
document.addEventListener("click", e => { const el = e.target.closest("[data-act]"); if (!el) return; const fn = acts[el.dataset.act]; if (fn) fn(el, e); });
document.addEventListener("submit", async e => { e.preventDefault(); const fn = forms[e.target.id]; if (!fn) return; try { await fbReady; } catch (err) { toast("No hay conexión. Revisa tu internet e inténtalo otra vez."); return; } fn(e.target); });
document.addEventListener("input", e => {
  if (e.target.closest("#f-priv")) S.pvDirty = true; else if (e.target.closest("[data-track]") && e.target.type !== "file") S.dirty = true;
  if (e.target.id === "nw-nombre"){ const u = $("#nw-user"); if (u && !u.dataset.touched) u.value = slug(e.target.value); }
  if (e.target.id === "nw-user") e.target.dataset.touched = "1";
});
document.addEventListener("change", e => {
  if (e.target.matches("[data-file]")) onFile(e.target);
  if (e.target.matches("[data-gallery]")) onGallery(e.target);
  if (e.target.id === "ev-fp-later"){ const d = $("#ev-fp"); if (d){ d.disabled = e.target.checked; if (e.target.checked) d.value = ""; else d.focus(); } S.dirty = true; }
  if (e.target.id === "nw-fp-later"){ const d = $("#nw-fp"); if (d){ d.disabled = e.target.checked; if (e.target.checked) d.value = ""; } }
  if (e.target.name === "arreglos"){ const m = $("#arr-more"); if (m) m.hidden = e.target.value !== "si"; }
});
document.addEventListener("keydown", e => {
  if ($(".lb") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { acts[e.key === "ArrowLeft" ? "lb-prev" : "lb-next"](); return; }
  if (e.key === "Escape") { closeModal(); if (S.bellOpen) { S.bellOpen = false; render(); } } });

let tx = null;
document.addEventListener("touchstart", e => { if (e.target.closest(".lb")) tx = e.touches[0].clientX; }, {passive:true});
document.addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 50) acts[dx > 0 ? "lb-prev" : "lb-next"](); }, {passive:true});

/* ---------- sin zoom: pellizco ni Ctrl + rueda ---------- */
["gesturestart", "gesturechange"].forEach(t => document.addEventListener(t, e => { if (!(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) e.preventDefault(); }));
document.addEventListener("wheel", e => { if (e.ctrlKey) e.preventDefault(); }, {passive:false});
document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "0"].includes(e.key)) e.preventDefault(); });

/* ---------- arranque ---------- */
const SES = "aa-sesion-" + MODE;
const remember = on => { try { if (on) localStorage.setItem(SES, "1"); else localStorage.removeItem(SES); } catch (e) {} };
function afterFirstData(){
  if (MODE === "novia"){
    const ids = Object.keys(S.brides);
    if (!ids.length){ S.view = "login"; render(); const e = $("#login-err"); if (e) e.textContent = "Esta cuenta no tiene un portal de novia."; signOut(auth).catch(() => {}); return; }
    S.sel = ids[0]; S.session = {role:"novia", id:ids[0]}; S.preview = false; remember(true); go("portal");
  } else {
    S.session = {role:"admin"}; remember(true); go("admin");
    const ask = () => { let asked = false; try { asked = !!localStorage.getItem(BIO + "-asked"); localStorage.setItem(BIO + "-asked", "1"); } catch (e) {} if (!asked && S.bioAvail && auth.currentUser && !bioFor(auth.currentUser.uid)) acts["bio-menu"](); };
    if (S.bioAvail === undefined) bioCheck().then(ask); else ask();
  }
}
function enterAs(user){
  if (MODE === "admin"){
    if (!S.adminHash || user.uid !== S.adminHash){ signOut(auth).catch(() => {}); S.view = "login"; render(); const e = $("#login-err"); if (e) e.textContent = "Esta cuenta no es la de la maquilladora."; return; }
    listenBrides(collection(fdb, "novias"));
  } else {
    if (S.adminHash && user.uid === S.adminHash){ S.view = "login"; render(); const e = $("#login-err"); if (e) e.textContent = "Tienes abierta la sesión de la maquilladora. Para ver el portal de una novia usa «Ver como novia» en el panel."; return; }
    listenBrides(query(collection(fdb, "novias"), where("uid", "==", user.uid)));
  }
}
function isTyping(){ const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
try { if (localStorage.getItem(SES)) S.view = "boot"; } catch (e) {}
render();
if (MODE === "admin") bioCheck().then(() => { if (S.view === "admin") render(); });
fbReady.then(() => store.init()).then(() => {
  if (S.view === "login" && MODE === "admin" && !S.adminHash && !isTyping()) render();
  onAuthStateChanged(auth, user => {
    if (S.settingUp) return;
    if (user){
      if (S.session || S.view === "lock") return;
      if (MODE === "admin" && bioFor(user.uid) && !bioUnlocked()){ S.pendingUser = user; S.view = "lock"; render(); return; }
      enterAs(user);
    }
    else {
      remember(false);
      if (S.session){ stopListening(); S.session = null; S.view = "login"; S.sel = null; render(); }
      else if (S.view === "boot"){ S.view = "login"; render(); }
    }
  });
}).catch(err => { console.error(err); S.ready = true; S.adminHash = null; if (S.view === "boot"){ S.view = "login"; render(); } else if (!isTyping()) render(); });
