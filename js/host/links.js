/* Saites, ko TV parāda QR kodos */
import { H } from './state.js';
import { baseUrl, withTestServer } from '../lib/util.js';

export const joinUrl      = () => withTestServer(baseUrl() + '?join=' + encodeURIComponent(H.peerId));
export const remoteUrl    = () => withTestServer(baseUrl() + '?join=' + encodeURIComponent(H.peerId) + '&k=' + H.key);
export const presenterUrl = () => baseUrl() + '?presenter=1';
