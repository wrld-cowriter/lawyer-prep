(function(L){
  'use strict';let db;
  const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))||fallback;}catch(e){return fallback;}};
  const device=()=>{const d=read('lp.device',{});if(!d.deviceId){d.deviceId=L.id();localStorage.setItem('lp.device',JSON.stringify(d));}return d;};
  const stores=['attempts','essays','library','problems','bank','meta'];
  const changed=()=>L.sync?.changed();
  const clean=value=>{const d=device(),secrets=[d.key,d.githubToken].filter(Boolean);const walk=v=>{if(typeof v==='string'){secrets.forEach(s=>{v=v.split(s).join('[비밀 값 제외]');});return v;}if(Array.isArray(v))return v.map(walk);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>!['token','githubToken','provider','model','models','lp.device'].includes(k)).map(([k,x])=>[k,walk(x)]));return v;};return walk(value);};
  L.store={
    open:()=>new Promise((resolve,reject)=>{const r=indexedDB.open('lp',1);r.onupgradeneeded=()=>stores.forEach(n=>{if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:'id'});});r.onsuccess=()=>{db=r.result;db.onversionchange=()=>db.close();resolve(db);};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('다른 창을 닫은 뒤 다시 열어 주세요.'));}),
    shared:()=>{const defaults={examDate:'2027-01-12',thrOx:2,thrMc:3,readCps:10,intervals:L.schedule.defaults(),updatedAt:'1970-01-01T00:00:00.000Z'};const s={...defaults,...read('lp.shared',{})};s.intervals=L.schedule.normalize(s.intervals);localStorage.setItem('lp.shared',JSON.stringify(s));return s;},
    saveShared:patch=>{const s={...L.store.shared(),...patch,updatedAt:new Date().toISOString()};localStorage.setItem('lp.shared',JSON.stringify(s));changed();return s;},
    receiveShared:s=>localStorage.setItem('lp.shared',JSON.stringify(s)),
    syncClean:clean,
    syncSettings:()=>{const d=device();return {mode:d.syncMode||'auto',repo:d.githubRepo||'',token:d.githubToken||'',verified:d.githubVerified||'',branch:d.githubBranch||''};},
    saveSync:patch=>{const d=device(),names={mode:'syncMode',repo:'githubRepo',token:'githubToken',verified:'githubVerified',branch:'githubBranch'};if((patch.repo!==undefined&&patch.repo!==d.githubRepo)||(patch.token!==undefined&&patch.token!==d.githubToken)){d.githubVerified='';d.githubBranch='';}Object.entries(patch).forEach(([k,v])=>{if(names[k])d[names[k]]=v;});localStorage.setItem('lp.device',JSON.stringify(d));},
    syncData:async()=>{const out={};for(const n of stores.filter(n=>n!=='meta'))out[n]=clean(await L.store.all(n));out.explanations=clean((await L.store.all('meta')).filter(r=>r.id.startsWith('explanation:')));const s=L.store.shared();out.shared=clean(Object.fromEntries(['examDate','thrOx','thrMc','readCps','intervals','updatedAt'].map(k=>[k,s[k]])));return out;},
    aiSettings:()=>{const d=device();return {provider:d.provider||'claude',key:d.key||'',model:d.model||'',models:d.models||[]};},
    saveAI:patch=>{localStorage.setItem('lp.device',JSON.stringify({...device(),...patch}));},
    ready:()=>{const d=device();return !!(d.key&&d.model);},
    deviceId:()=>device().deviceId,
    addAttempt:async value=>{await L.store.tx('attempts','readwrite',s=>s.add(value));changed();},
    get:(name,id)=>L.store.tx(name,'readonly',s=>s.get(id)),
    all:name=>L.store.tx(name,'readonly',s=>s.getAll()),
    put:async(name,value)=>{const result=await L.store.write(name,{...value,updatedAt:new Date().toISOString()});if(name!=='meta'||value.id.startsWith('explanation:'))changed();return result;},
    write:(name,value)=>L.store.tx(name,'readwrite',s=>s.put(value)),
    remove:async(name,id)=>{await L.store.erase(name,id);if(name!=='meta'||id.startsWith('explanation:'))changed();},
    erase:(name,id)=>L.store.tx(name,'readwrite',s=>s.delete(id)),
    tx:(name,mode,fn)=>new Promise((resolve,reject)=>{const t=db.transaction(name,mode);let r;try{r=fn(t.objectStore(name));}catch(e){reject(e);return;}t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error||r.error);t.onabort=()=>reject(t.error||new Error('저장하지 못했습니다. 저장 공간을 확인해 주세요.'));})
  };
})(LP);
