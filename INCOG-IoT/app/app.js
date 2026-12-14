const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const channels = [
  {id:1,name:"Output One",gpio:25,on:false},
  {id:2,name:"Output Two",gpio:32,on:false},
  {id:3,name:"Output Three",gpio:33,on:false},
  {id:4,name:"Output Four",gpio:16,on:false}
];
let mode = "simulation", host = "http://192.168.4.1", token = "incog-local-01", toastTimer;
let pollTimer = null, lastDeviceStatus = null, deferredInstallPrompt = null;

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2800);
}
function card(c) {
  return `<article class="channel ${c.on?'on':''}"><div class="channel-top"><div class="bulb">◉</div><button class="toggle ${c.on?'on':''}" data-toggle="${c.id}" aria-label="Turn ${c.name} ${c.on?'off':'on'}" aria-pressed="${c.on}"></button></div><h4>${c.name}</h4><small>GPIO ${c.gpio} · <strong class="state-word">${c.on?'ON':'OFF'}</strong></small></article>`;
}
function render() {
  const html = channels.map(card).join("");
  $("#quickChannels").innerHTML = html; $("#allChannels").innerHTML = html;
  $("#activeCount").textContent = `${channels.filter(c=>c.on).length} / 4`;
  $("#mapping").innerHTML = channels.map(c=>`<div class="map-item">${c.name}<b>GPIO ${c.gpio} · ${c.on?'ON':'OFF'}</b></div>`).join("");
  $$('[data-toggle]').forEach(b => b.addEventListener('click', () => toggle(+b.dataset.toggle)));
}
async function api(path, body) {
  const url = host.replace(/\/$/, "") + path;
  const headers = {"Content-Type":"application/json", "X-INCOG-Token":token};
  if (window.incogNative?.request) return await window.incogNative.request({url,method:body?"POST":"GET",headers,body:body?JSON.stringify(body):undefined});
  const res = await fetch(url,{method:body?"POST":"GET",headers,body:body?JSON.stringify(body):undefined,cache:"no-store"});
  if (!res.ok) throw new Error(`Device returned HTTP ${res.status}`);
  return await res.json();
}
function updateDeviceInfo(s) {
  lastDeviceStatus = s;
  if (Array.isArray(s.outputs)) s.outputs.forEach(x => { const c=channels.find(c=>c.id===x.channel); if(c)c.on=!!x.on; });
  $("#deviceStat").textContent = "Online";
  $("#deviceSub").textContent = `${s.device || 'ESP32'} · ${s.firmware || 'Firmware'}`;
  $("#connectionStat").textContent = s.wifi_connected ? "Wi-Fi connected" : "Direct AP";
  $("#connectionSub").textContent = s.wifi_connected ? (s.internet_connected ? "Internet available" : "Wi-Fi; internet unverified") : `${s.ap_ssid || 'INCOG-SETUP'} · ${s.connected_clients ?? '—'} client(s)`;
  $("#lastResponse").textContent = "Live · just updated";
  $("#networkName").textContent = s.wifi_connected ? (s.sta_ssid || "Wi-Fi connected") : (s.ap_ssid || "INCOG-SETUP");
  $("#networkMode").textContent = s.network_mode || "access_point";
  $("#displayType").textContent = s.display || "Unknown";
  $("#deviceIp").textContent = s.ip || "—";
  $("#internetState").textContent = s.internet_connected ? "Available" : "Not connected / not verified";
  $("#modePill").textContent = "● DEVICE ONLINE";
  $("#sideState").textContent = "ESP32 online";
  render();
}
function markDisconnected(error) {
  stopPolling(); mode = "offline";
  $("#modePill").textContent = "● DEVICE OFFLINE";
  $("#sideState").textContent = "ESP32 unreachable";
  $("#deviceStat").textContent = "Offline";
  $("#deviceSub").textContent = error || "No response from ESP32";
  $("#connectionStat").textContent = "Disconnected";
  $("#connectionSub").textContent = "Check Wi-Fi and device power";
  $("#lastResponse").textContent = "Connection lost";
}
function stopPolling(){ if(pollTimer){clearInterval(pollTimer);pollTimer=null;} }
function startPolling(){ stopPolling(); pollTimer=setInterval(async()=>{ if(mode!=="device")return; try{updateDeviceInfo(await api("/api/status"));}catch(e){markDisconnected(e.message);toast("ESP32 connection lost");}},3000); }
async function toggle(id) {
  if(mode==="offline"){toast("ESP32 is offline. Reconnect before controlling hardware.");return;}
  const c=channels.find(x=>x.id===id), next=!c.on;
  if(mode==="device"){
    try{const result=await api("/api/output",{channel:id,on:next});c.on=!!result.on;toast(`${c.name} ${c.on?'ON':'OFF'}`);render();}
    catch(e){toast("Output command failed: "+e.message);}
  } else { c.on=next;toast(`${c.name} ${next?'ON':'OFF'} (simulation)`);render(); }
}
async function setAllOff(){
  if(mode==="offline"){toast("ESP32 is offline. Reconnect before sending commands.");return;}
  if(mode==="device"){
    for(const c of channels){if(c.on){try{await api("/api/output",{channel:c.id,on:false});c.on=false;}catch(e){toast("Could not switch every output off: "+e.message);render();return;}}}
  } else channels.forEach(c=>c.on=false);
  render();toast("All outputs are OFF");
}
function setMode(m){
  if(m!=="device")stopPolling(); mode=m;
  if(m==="simulation"){
    $("#modePill").textContent="● SIMULATION";$("#sideState").textContent="Simulation mode";
    $("#deviceStat").textContent="Simulator";$("#deviceSub").textContent="Hardware is not connected";
    $("#connectionStat").textContent="Local simulation";$("#connectionSub").textContent="No device connection";
    $("#lastResponse").textContent="Not connected";
  }
}
async function connect(){
  host=$("#host").value.trim();token=$("#token").value.trim();
  if(!/^https?:\/\//i.test(host)){toast("Enter a full address such as http://192.168.4.1");return;}
  try{const s=await api("/api/status");mode="device";updateDeviceInfo(s);startPolling();toast("Connected to "+(s.device||"INCOG ESP32"));}
  catch(e){markDisconnected(e.message);toast("Connection failed: "+e.message);}
}
$$('.nav').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));
function showPage(id){$$('.page').forEach(p=>p.classList.toggle('show',p.id===id));$$('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page===id));$("#pageTitle").textContent=({overview:"Overview",outputs:"Output channels",display:"Display Studio",device:"Device & connection"})[id]||"Overview";}
$$('[data-goto]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.goto)));
$("#allOff").addEventListener('click',setAllOff);
$("#connectBtn").addEventListener('click',connect);
$("#simBtn").addEventListener('click',()=>{setMode("simulation");toast("Simulation mode active");});
$("#refreshBtn").addEventListener('click',async()=>{if(mode==="device"){try{updateDeviceInfo(await api("/api/status"));toast("Live device status updated");}catch(e){markDisconnected(e.message);toast("Refresh failed: "+e.message);}}else{render();toast("Simulator refreshed");}});
$("#displayText").addEventListener('input',()=>{$("#charCount").textContent=$("#displayText").value.length+" / 160";$("#screenPreview").textContent=$("#displayText").value||" ";});
$("#sendDisplay").addEventListener('click',async()=>{const text=$("#displayText").value.trim();if(!text){toast("Enter a message first");return;}if(mode==="offline"){toast("ESP32 is offline. Reconnect before sending a message.");return;}if(mode==="device"){try{await api("/api/display",{text});toast("Message sent to ESP32 display");}catch(e){toast("Display request failed: "+e.message);}}else{$("#screenPreview").textContent=text;toast("Preview updated (simulation)");}});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e;$("#installBtn").hidden=false;});
$("#installBtn").addEventListener('click',async()=>{if(!deferredInstallPrompt){toast("Use your browser menu and choose Install app / Add to Home screen");return;}deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;$("#installBtn").hidden=true;});
render();
if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener('load',()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
