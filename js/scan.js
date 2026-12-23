/* QR koda skenēšana ar kameru tieši lapā (telefonā). Telefona kameras lietotni no lapas atvērt nevar.
   QR lasītājs jsQR 1.4.0 (Apache-2.0, js/vendor) tiek ielādēts tikai tad, kad skenē.
   Pieņem tikai šīs spēles saites (tā pati adrese + ?join=), citus kodus neatver. */
const LIB = 'js/vendor/jsQR-1.4.0.js';
let libP = null;

function loadLib(){
  if (window.jsQR) return Promise.resolve();
  return libP ||= new Promise((ok, bad) => {
    const s = document.createElement('script');
    s.src = LIB; s.onload = ok;
    s.onerror = () => { libP = null; s.remove(); bad(Object.assign(new Error('lib'), {name:'LibError'})); };
    document.head.append(s);
  });
}

/** Spēles pievienošanās saite no QR teksta vai null (cita adrese / nav ?join=) */
export function joinLink(text){
  try{
    const u = new URL(text, location.href), page = p => p.replace(/\/index\.html$/, '/');   // „/” un „/index.html” – tā pati lapa
    return u.origin === location.origin && page(u.pathname) === page(location.pathname) && u.searchParams.get('join') ? u.href : null;
  }catch(e){ return null; }
}

/** Ieslēdz kameru <video> elementā un ik 200 ms meklē QR kodu. onText(teksts) – katram atrastajam kodam.
    Atgriež apturēšanas funkciju; kļūda (nav kameras, nav atļaujas, nav bibliotēkas) – izmet. */
export async function startScan(video, onText){
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('nocam'), {name:'NotFoundError'});
  await loadLib();
  const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}, audio:false});
  let timer = 0, stopped = false;
  const stop = () => {
    if (stopped) return; stopped = true;
    clearInterval(timer);
    stream.getTracks().forEach(tr => tr.stop());
    video.srcObject = null;
    removeEventListener('pagehide', stop);
  };
  addEventListener('pagehide', stop);
  video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
  video.srcObject = stream;
  try{ await video.play(); }catch(e){}
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  timer = setInterval(() => {
    if (stopped || video.readyState < 2 || !video.videoWidth) return;
    const k = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    const w = canvas.width = Math.round(video.videoWidth * k), hgt = canvas.height = Math.round(video.videoHeight * k);
    ctx.drawImage(video, 0, 0, w, hgt);
    const code = window.jsQR(ctx.getImageData(0, 0, w, hgt).data, w, hgt);
    if (code && code.data && !stopped) onText(code.data);
  }, 200);
  return stop;
}
