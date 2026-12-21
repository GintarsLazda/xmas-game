/* Datu glabāšana pārlūkā: localStorage (JSON) un IndexedDB (faili, piem., uzvaras dziesma) */
import { STORAGE } from '../config.js';

export function lsGet(key, def){
  try{ const v = localStorage.getItem(key); return v == null ? def : JSON.parse(v); }catch(e){ return def; }
}
export function lsSet(key, value){
  try{ localStorage.setItem(key, JSON.stringify(value)); }catch(e){}
}

function idbOpen(){
  return new Promise((res, rej)=>{
    const q = indexedDB.open(STORAGE.songDb, 1);
    q.onupgradeneeded = () => q.result.createObjectStore('files');
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
export async function idbGet(key){
  const db = await idbOpen();
  return new Promise((res, rej)=>{
    const q = db.transaction('files').objectStore('files').get(key);
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
}
/** value == null → izdzēš */
export async function idbPut(key, value){
  const db = await idbOpen();
  return new Promise((res, rej)=>{
    const tx = db.transaction('files', 'readwrite'), store = tx.objectStore('files');
    value == null ? store.delete(key) : store.put(value, key);
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
  });
}
