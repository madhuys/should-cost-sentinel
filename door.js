/* The lock. The files behind this page are encrypted; the key is made from the username and password in this browser and is never sent anywhere.
   Ask is answered by the app's server: it gets a proof worked out from the key, from which neither the key nor the password can be found. */
import bottle from "./bottle.js?v=f2bc3c297c";
const LOCK = {"salt":"F3vA5m9N0+ZwM1xFeDETPQ==","cost":{"parallelism":1,"iterations":3,"memorySize":131072},"app":{"file":"3fb79d7776722d4a.bin","size":51286},"data":{"file":"967b227b7607e507.bin","size":1811277}};
const SERVER = "https://shouldcost.fuos.ai/public/"; // where Ask is answered; empty: this copy has no Ask
const $ = (s) => document.querySelector(s), KEEP = "scs-key", WORK = "scs-work", text = new TextEncoder(), told = (t, no) => { $("#told").textContent = t; $("#told").classList.toggle("no", !!no); };
const b64 = (a) => btoa(String.fromCharCode(...a)), raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const pot = (box, k) => { try { return k === undefined ? box.getItem(KEEP) : k ? box.setItem(KEEP, k) : box.removeItem(KEEP); } catch { return null; } };
const stage = bottle($("#bottle"), $("#tags"), $(".floor"));

const makeKey = (user, pass) => new Promise((ok, no) => { const w = new Worker("kdf.js?v=f2bc3c297c"); w.onmessage = ({ data }) => { w.terminate(); data.key ? ok(data.key) : no(Error(data.error)); }; w.onerror = (e) => { w.terminate(); no(Error(e.message || "The key could not be made.")); }; w.postMessage({ secret: JSON.stringify([user.trim().toLowerCase(), pass]), salt: raw(LOCK.salt), cost: LOCK.cost }); });
const use = (key) => crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt", "decrypt"]);
const plain = (key, name, box) => crypto.subtle.decrypt({ name: "AES-GCM", iv: box.slice(0, 12), additionalData: text.encode(name) }, key, box.slice(12));
const gunzip = (buf) => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
async function get({ file, size }, on) {
  const r = await fetch(file); if (!r.ok) throw TypeError("missing");
  if (!r.body || !on) return new Uint8Array(await r.arrayBuffer());
  const out = new Uint8Array(size), from = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await from.read(); if (done) return out; out.set(value, n); n += value.length; on(n / size); }
}

async function enter(bytes) {
  const key = await use(bytes); let app; const box = await get(LOCK.app);
  try { app = JSON.parse(await gunzip(await plain(key, "app", box))); } catch { return false; }
  told("Opening the workbooks"); stage.fill(.06);
  const data = JSON.parse(await gunzip(await plain(key, "data", await get(LOCK.data, (p) => stage.fill(.06 + .9 * p))))); stage.fill(1);
  pot(sessionStorage, b64(bytes));
  let kept = {}; try { const s = localStorage.getItem(WORK); if (s) kept = JSON.parse(new TextDecoder().decode(await plain(key, "work", raw(s)))); } catch {}
  const save = async (work) => { const iv = crypto.getRandomValues(new Uint8Array(12)), sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: text.encode("work") }, key, text.encode(JSON.stringify(work)))), all = new Uint8Array(12 + sealed.length); all.set(iv); all.set(sealed, 12); let s = ""; for (let i = 0; i < all.length; i += 32768) s += String.fromCharCode(...all.subarray(i, i + 32768)); try { localStorage.setItem(WORK, btoa(s)); } catch { throw Error("This browser could not keep the change. Its storage is full or switched off."); } };
  const url = {}, module = (name) => { let s = app.files[name]; for (const [k, v] of Object.entries(url)) s = s.replaceAll(`"./${k}"`, `"${v}"`); url[name] = URL.createObjectURL(new Blob([s], { type: "text/javascript" })); };
  ["engine.js", "server.js", "live.js", "desk.js", "app.js"].forEach(module);
  const answer = (await import(url["server.js"])).default(data, kept, save), real = window.fetch.bind(window);
  const sign = await crypto.subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), proof = [...new Uint8Array(await crypto.subtle.sign("HMAC", sign, text.encode("should-cost ask 1")))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const far = async (path, opt = {}) => { try { return await real(SERVER + path, { ...opt, headers: { ...opt.headers, Authorization: "Bearer " + proof }, credentials: "omit", cache: "no-store" }); } catch { return new Response(JSON.stringify({ detail: "Ask cannot be reached now. The rest of this copy works without it." }), { status: 503 }); } };
  window.fetch = (path, opt) => typeof path !== "string" || !path.startsWith("api/") ? real(path, opt) : SERVER && /^api\/(ask|tables)\b/.test(path) ? far(path.slice(4), opt) : answer(path.slice(4), opt);
  window.scsWeb = { ask: !!SERVER, saved: data.saved, lock() { pot(sessionStorage, ""); location.href = location.pathname; } };
  document.addEventListener("click", async (e) => {
    const a = e.target.closest?.('a[href^="api/"]'), m = a && /^api\/models\/(\d+)\/original$/.exec(a.getAttribute("href")); if (!a) return; e.preventDefault(); const f = m && app.originals[m[1]]; if (!f) return;
    const was = a.textContent; a.textContent = "Unlocking";
    try { const href = URL.createObjectURL(new Blob([await plain(key, "original-" + m[1], await get(f))], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })), d = document.createElement("a"); d.href = href; d.download = f.name; d.click(); setTimeout(() => URL.revokeObjectURL(href), 60000); a.textContent = was; } catch { a.textContent = "Could not download"; }
  }, true);
  document.body.classList.add("leaving"); await stage.leave(); stage.stop();
  const style = document.createElement("style"); style.textContent = app.files["app.css"]; document.head.append(style); $("#door-look").remove(); document.body.className = "";
  document.body.innerHTML = app.files.body; await import(url["app.js"]); return true;
}

const busy = (on) => { $("#open").disabled = on; $("#user").readOnly = $("#pass").readOnly = on; };
$("#form").addEventListener("submit", async (e) => {
  e.preventDefault(); busy(true); told("Checking"); stage.fill(.02);
  try {
    if (await enter(await makeKey($("#user").value, $("#pass").value))) return;
    stage.no(); told("That username and password do not open it.", true); busy(false); $("#pass").select();
  } catch (x) { console.error(x); if ($("#form")) { stage.fill(1); told(x instanceof TypeError ? "The files could not be reached. Check your connection and try again." : "This browser could not open it. Try a current version of Chrome, Edge, Safari or Firefox.", true); busy(false); } }
});
const again = pot(sessionStorage);
if (again) { busy(true); told("Opening"); enter(raw(again)).then((ok) => { if (!ok) throw 0; }).catch(() => { pot(sessionStorage, ""); if ($("#form")) { told(""); stage.fill(1); busy(false); } }); }
else if (matchMedia("(min-width: 821px)").matches) $("#user").focus();
