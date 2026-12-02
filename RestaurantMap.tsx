import React, {useEffect, useRef, useState} from 'react';
import {Text, View} from 'react-native';
import {WebView} from 'react-native-webview';

import {semanticTokens} from './tokens';
import type {Restaurant} from './restaurants';

const key = process.env.EXPO_PUBLIC_NAVER_MAP_KEY_ID;
const baseUrl = process.env.EXPO_PUBLIC_NAVER_MAP_WEB_URL;
const source = {baseUrl, html: `<!DOCTYPE html><html lang="ko"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body,#map{margin:0;width:100%;height:100%}#map{transition:filter 240ms ease-in-out}@media(prefers-reduced-motion:reduce){#map{transition:none}}body.night #map{filter:invert(.92)}#map img{filter:saturate(.6)}.place-pin{box-sizing:border-box;width:12px;height:12px;border-radius:50%;background:#D5F56C;border:1px solid #53652B;box-shadow:0 1px 3px #0003}body.night .place-pin{filter:invert(1)}.place-bubble{position:relative;max-width:220px;padding:12px 16px;margin-bottom:10px;border-radius:16px;background:#F7F8F3;color:#1D211A;box-shadow:0 3px 14px #0003;font:14px system-ui;white-space:normal;overflow-wrap:anywhere}.place-bubble:after{content:'';position:absolute;bottom:-6px;left:calc(50% - 6px);width:12px;height:12px;background:inherit;transform:rotate(45deg)}.place-bubble strong{display:block;font-weight:700;line-height:20px}.place-bubble span{display:block;color:#5C6354;font-size:12px;line-height:18px;margin-top:3px}body.night .place-bubble{background:#20231D;color:#F2F5EB;filter:invert(1)}body.night .place-bubble span{color:#B9C1AD}</style><div id="map"></div>
<script>
const notify = message => window.ReactNativeWebView.postMessage(message);
window.navermap_authFailure = () => notify('error');
function renderRestaurantMap(){
 const map = new naver.maps.Map('map',{center:new naver.maps.LatLng(37.545,127.055),zoom:16});
 function reportBounds(){
   const bounds=map.getBounds(), sw=bounds.getSW(), ne=bounds.getNE();
   notify('bounds:'+ [sw.lng(),sw.lat(),ne.lng(),ne.lat()].map(n=>n.toFixed(5)).join(','));
 }
 let selectedPlace = null;
 const bubble = new naver.maps.InfoWindow({
   backgroundColor:'transparent',borderWidth:0,disableAnchor:true,disableAutoPan:true,
   pixelOffset:new naver.maps.Point(0,-12)
 });
 window.showSelection = (place, bottomOverlayHeight) => {
   selectedPlace = place;
   draw();
   bubble.close();
   if (!place) return;
   const content = document.createElement('div');
   content.className = 'place-bubble';
   const name = document.createElement('strong');
   name.textContent = place.name;
   const category = document.createElement('span');
   category.textContent = place.category || '카테고리 미확인';
   content.append(name,category);
   bubble.setContent(content);
   const position = new naver.maps.LatLng(place.lat,place.lng);
   bubble.open(map,position);
   const projection = map.getProjection();
   const point = projection.fromCoordToOffset(position);
   const center = projection.fromOffsetToCoord(new naver.maps.Point(point.x,point.y + bottomOverlayHeight/2));
   map.panTo(center,{duration:300});

 };
 const markers = new Map();
 let places = [];
 function draw() {
   const bounds = map.getBounds();
   const visible = new Set();
   const displayed = selectedPlace ?
     [...places.filter(place=>place.id!==selectedPlace.id).slice(0,99),selectedPlace] : places;
   for (const place of displayed) {
     const position = new naver.maps.LatLng(place.lat,place.lng);
     if (!bounds.hasLatLng(position)) continue;
     visible.add(place.id);
     const existing = markers.get(place.id);
     if (existing) {
       existing.marker.setPosition(position);
       existing.marker.setTitle(place.name);
       existing.place = place;
       continue;
     }
     const marker = new naver.maps.Marker({
       map,position,title:place.name,
       icon:{content:'<div class="place-pin"></div>',anchor:new naver.maps.Point(6,6)}
     });
     const entry = {marker,place,listener:null};
     entry.listener = naver.maps.Event.addListener(marker,'click',() => {
       notify('place:'+JSON.stringify(entry.place));
     });
     markers.set(place.id,entry);
   }
   for (const [id,entry] of markers) {
     if (visible.has(id)) continue;
     naver.maps.Event.removeListener(entry.listener);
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

export default function RestaurantMap({places,nightOnly,onBounds,onSelect,selected,bottomOverlayHeight}: {bottomOverlayHeight:number; selected:Restaurant | null; onSelect:(place:Restaurant)=>void; onBounds:(rect:string)=>void; places: readonly Restaurant[]; nightOnly: boolean}) {
  const mode = nightOnly ? 'dark' : 'light';
  const web = useRef<WebView<unknown>>(null);
  const [status,setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    if (status === 'ready') web.current?.injectJavaScript(`document.body.classList.toggle('night', ${nightOnly});window.showPlaces(${JSON.stringify(places)});true;`);
  }, [places,status,nightOnly]);
  useEffect(() => {
    if (status === 'ready') {
      web.current?.injectJavaScript(`window.showSelection(${JSON.stringify(selected)}, ${bottomOverlayHeight});true;`);
    }
  },[status,selected,bottomOverlayHeight]);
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
      if (message.startsWith('place:')) {
        try {
          const place = JSON.parse(message.slice(6));
          if (typeof place.id === 'string' && typeof place.name === 'string' &&
              typeof place.category === 'string' && typeof place.address === 'string' &&
              Number.isFinite(place.lat) && Number.isFinite(place.lng)) onSelect(place);
        } catch { /* Ignore incomplete WebView messages. */ }
      }
      if (message === 'ready' || message === 'error') setStatus(message);
    }}/>;
}
