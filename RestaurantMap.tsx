import React, {useEffect, useRef, useState} from 'react';
import {Text, View} from 'react-native';
import {WebView} from 'react-native-webview';

import {semanticTokens} from './tokens';
import type {Restaurant} from './restaurants';

const key = process.env.EXPO_PUBLIC_NAVER_MAP_KEY_ID;
const baseUrl = process.env.EXPO_PUBLIC_NAVER_MAP_WEB_URL;
const source = {baseUrl, html: `<!DOCTYPE html><html lang="ko"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body,#map{margin:0;width:100%;height:100%}#map{transition:filter 240ms ease-in-out}@media(prefers-reduced-motion:reduce){#map{transition:none}}body.night #map{filter:invert(.92)}#map img{filter:saturate(.6)}.cluster{display:grid;place-items:center;box-sizing:border-box;width:40px;height:40px;border:2px solid #24291E;border-radius:50%;background:#D5F56C;color:#24291E;font:600 14px system-ui;box-shadow:0 2px 6px #0003}body.night .cluster{filter:invert(1)}.place-pin{width:16px;height:16px;border-radius:50%;background:#D5F56C;border:3px solid #24291E;box-shadow:0 0 0 4px #d5f56c55}body.night .place-pin{filter:invert(1)}</style><div id="map"></div>
<script>
const notify = message => window.ReactNativeWebView.postMessage(message);
window.navermap_authFailure = () => notify('error');
function renderRestaurantMap(){
 const map = new naver.maps.Map('map',{center:new naver.maps.LatLng(37.545,127.055),zoom:16});
 function reportBounds(){
   const bounds=map.getBounds(), sw=bounds.getSW(), ne=bounds.getNE();
   notify('bounds:'+ [sw.lng(),sw.lat(),ne.lng(),ne.lat()].map(n=>n.toFixed(5)).join(','));
 }
 const markers = new Map();
 let places = [];
 function clusterIcon(count) {
   return {content:'<div class="cluster">'+count+'</div>',anchor:new naver.maps.Point(20,20)};
 }
 function draw() {
   const zoom = map.getZoom();
   const scale = 256 * Math.pow(2,zoom);
   const groups = new Map();
   const bounds = map.getBounds();
   for (const place of places) {
     const position = new naver.maps.LatLng(place.lat,place.lng);
     if (!bounds.hasLatLng(position)) continue;
     // Anchor cells to the world so small pans keep existing cluster IDs.
     const sin = Math.sin(place.lat * Math.PI / 180);
     const x = Math.floor((place.lng+180)/360 * scale/64);
     const y = Math.floor((0.5-Math.log((1+sin)/(1-sin))/(4*Math.PI)) * scale/64);
     const cell = zoom >= map.getMaxZoom() ? place.id : zoom+':'+x+':'+y;
     const group = groups.get(cell) || {count:0,lat:0,lng:0,first:place};
     group.count++;
     group.lat += place.lat;
     group.lng += place.lng;
     groups.set(cell,group);
   }
   const visible = new Set();
   for (const [cell,group] of groups) {
     const clustered = group.count > 1;
     const id = clustered ? 'cluster:'+cell : 'place:'+group.first.id;
     visible.add(id);
     const lat = group.lat/group.count, lng = group.lng/group.count;
     const existing = markers.get(id);
     if (existing) {
       if (existing.lat !== lat || existing.lng !== lng) existing.marker.setPosition(new naver.maps.LatLng(lat,lng));
       if (existing.count !== group.count) {
         existing.marker.setIcon(clusterIcon(group.count));
         existing.marker.setTitle('음식점 '+group.count+'곳 확대');
       }
       Object.assign(existing,{lat,lng,count:group.count});
       continue;
     }
     const options = {map,position:new naver.maps.LatLng(lat,lng),title:group.first.name,
       icon:{content:'<div class="place-pin"></div>',anchor:new naver.maps.Point(11,11)}};
     if (clustered) {
       options.icon = clusterIcon(group.count);
       options.title = '음식점 '+group.count+'곳 확대';
     }
     const marker = new naver.maps.Marker(options);
     const listener = naver.maps.Event.addListener(marker,'click',() => {
       if (!clustered) { notify('place:'+group.first.id); return; }
       map.morph(marker.getPosition(),Math.min(map.getZoom()+2,map.getMaxZoom()));
     });
     markers.set(id,{marker,listener,count:group.count,lat,lng});
   }
   for (const [id,entry] of markers) {
     if (visible.has(id)) continue;
     if (entry.listener) naver.maps.Event.removeListener(entry.listener);
     entry.marker.setMap(null);
     markers.delete(id);
   }
 }
 naver.maps.Event.addListener(map,'idle',() => {draw(); reportBounds();});
 reportBounds();
 window.showPlaces = data => { places=data; draw(); };
 notify('ready');
}
</script><script src="https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(key || '')}" onerror="notify('error')"></script>
<script>
try { renderRestaurantMap(); } catch { notify('error'); }
</script></html>`};

export default function RestaurantMap({places,nightOnly,onBounds,onSelect}: {onSelect:(id:string)=>void; onBounds:(rect:string)=>void; places: readonly Restaurant[]; nightOnly: boolean}) {
  const mode = nightOnly ? 'dark' : 'light';
  const web = useRef<WebView<unknown>>(null);
  const [status,setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    if (status === 'ready') web.current?.injectJavaScript(`document.body.classList.toggle('night', ${nightOnly});window.showPlaces(${JSON.stringify(places.map(({id,name,lat,lng})=>({id,name,lat,lng})))});true;`);
  }, [places,status,nightOnly]);
  useEffect(() => {
    if (!key || !baseUrl || status === 'error') onBounds('127.048,37.540,127.062,37.550');
  },[status,onBounds]);
  if (!key || !baseUrl || status === 'error') return (
    <View style={{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:semanticTokens['bg/subtle'][mode]}}>
      <Text style={{fontFamily:'Pretendard-Regular',color:semanticTokens['text/primary'][mode]}}>{key && baseUrl ? '네이버 지도를 불러오지 못했어요.' : '네이버 지도 연결 설정이 필요해요.'}</Text>
    </View>
  );
  return <WebView<unknown> ref={web} source={source} originWhitelist={['*']}
    onError={() => setStatus('error')} onMessage={event => {
      const message = event.nativeEvent.data;
      if (/^bounds:-?[0-9.]+(?:,-?[0-9.]+){3}$/.test(message)) onBounds(message.slice(7));
      if (message.startsWith('place:')) onSelect(message.slice(6));
      if (message === 'ready' || message === 'error') setStatus(message);
    }}/>;
}
