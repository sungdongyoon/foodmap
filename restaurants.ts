export interface Restaurant {
  id: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
}
export const categories = ['전체','양식','일식','한식','중식','햄버거','피자','치킨','초밥','우동'] as const;
export type Category = (typeof categories)[number];

// Independently checked schedules. Never infer opening hours from an industry category.
const verifiedHours = [{
  names:['소무관','소무관성수본점'],
  address:'서울 성동구 상원10길 8-1',
  source:'https://somugwanseongsu.com/ko/',
  checked:'2026-11-30',
  phone:'0507-1353-9814',
  schedule:'월–금 11:00–21:00 · 휴게 15:00–17:00 · 토·일 휴무',
  days:[1,2,3,4,5],
  periods:[['11:00','15:00'],['17:00','21:00']],
}];

export function verifiedDetails(place: Restaurant) {
  const address = place.address.replace(/^서울특별시 /,'서울 ').trim();
  return verifiedHours.find(entry => entry.address===address && entry.names.includes(place.name.replace(/\s/g,'')));
}

export function hasVerifiedNightHours(place: Restaurant) {
  return verifiedDetails(place)?.periods.some(([open,close]) => open!==close && (close<open || open<'05:00' || close>'18:00')) ?? false;
}
