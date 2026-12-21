/* Sīkas vispārīgas palīgfunkcijas */

export const params = new URLSearchParams(location.search);

/** Lapas adrese bez parametriem */
export const baseUrl = () => location.href.split('#')[0].split('?')[0];

/** Testos ?ps=host:port norāda lokālu PeerJS serveri – saglabājam to arī ģenerētajās saitēs */
/** Saite uz instrukciju (?help), saglabājot testa servera parametru */
export const helpUrl = theme => withTestServer(baseUrl() + '?help' + (theme ? '&theme=' + encodeURIComponent(theme) : ''));
export const withTestServer = url => params.get('ps') ? url + '&ps=' + params.get('ps') : url;

/** Nejauša virkne bez viegli sajaucamiem simboliem (0/o, 1/l/i) */
export function rand(n){
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (const x of crypto.getRandomValues(new Uint8Array(n))) s += a[x % a.length];
  return s;
}
export const randomInt = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;

export const medal = place => place === 1 ? '🏆' : place === 2 ? '🥈' : place === 3 ? '🥉' : place + '.';

/** '1:05' | '65' | '1:05,5' → sekundes */
export function parseTime(v){
  const m = String(v).trim().match(/^(?:(\d+):)?(\d+(?:[.,]\d+)?)$/);
  return m ? (+(m[1] || 0)) * 60 + parseFloat(m[2].replace(',', '.')) : 0;
}
/** sekundes → 'm:ss' */
export function fmtTime(sec){
  sec = Math.max(0, +sec || 0);
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + (Math.round(s * 10) / 10);
}

/** Komandas nosaukuma tīrīšana (atstarpes, garums) */
export const cleanName = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);

export function vibrate(pattern){ try{ navigator.vibrate && navigator.vibrate(pattern); }catch(e){} }
