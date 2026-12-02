import {useEffect,useState} from 'react';
import Constants from 'expo-constants';
import {NativeModules} from 'react-native';
import {type Category,type Restaurant} from './restaurants';

function apiOrigin() {
  if (process.env.EXPO_PUBLIC_FOODMAP_API_URL) return process.env.EXPO_PUBLIC_FOODMAP_API_URL;
  if (__DEV__) {
    const bundleUrl = Constants.manifest2?.launchAsset?.url;
    if (bundleUrl && /^https?:\/\//i.test(bundleUrl)) return new URL(bundleUrl).origin;
    const host = Constants.expoConfig?.hostUri;
    if (host) return new URL(host.includes('://') ? host : 'http://' + host).origin;
  }
  const script = NativeModules.SourceCode?.scriptURL;
  if (__DEV__ && typeof script==='string' && /^https?:/.test(script)) return new URL(script).origin;
  throw new Error('음식점 검색 서버 주소를 설정해 주세요.');
}

export function useRestaurantSearch(rect:string | null,query:string,category:Category,nightOnly=false) {
  const [places,setPlaces] = useState<Restaurant[]>([]);
  const [loading,setLoading] = useState(false);
  const [message,setMessage] = useState('');
  const [attempt,setAttempt] = useState(0);
  useEffect(() => {
    if (!rect) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setMessage('');
      try {
        const q = [query.trim(),category==='전체'?'':category].filter(Boolean).join(' ');
        const url = new URL('/api/places',apiOrigin());
        url.searchParams.set('rect',rect);
        url.searchParams.set('q',q);
        url.searchParams.set('night',nightOnly ? '1' : '0');
        const response = await fetch(url.toString(),{signal:controller.signal});
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.places)) throw new Error(data.error || '음식점 검색에 실패했어요.');
        if (!controller.signal.aborted) { setPlaces(data.places); setMessage(''); }
      } catch (error) {
        if (!controller.signal.aborted) {
          setPlaces([]);
          setMessage(error instanceof Error ? error.message : '음식점 검색에 실패했어요.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    },350);
    return () => {clearTimeout(timer); controller.abort();};
  },[rect,query,category,nightOnly,attempt]);
  return {places,message,loading,retry:()=>setAttempt(value=>value+1)};
}
