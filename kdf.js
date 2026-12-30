importScripts("argon2.umd.min.js");
onmessage = async ({ data: { secret, salt, cost } }) => { try { postMessage({ key: await hashwasm.argon2id({ password: secret, salt, ...cost, hashLength: 32, outputType: "binary" }) }); } catch (e) { postMessage({ error: String(e) }); } };
