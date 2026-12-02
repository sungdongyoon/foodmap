import {findHours,hasNightHours,type VerifiedHours} from './server/hours.cjs';

export interface Restaurant {
  hours?: VerifiedHours;
  id: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
}
export const categories = ['전체','양식','일식','한식','중식','햄버거','피자','치킨','초밥','우동'] as const;
export type Category = (typeof categories)[number];

export function verifiedDetails(place: Restaurant) {
  return place.hours || findHours(place);
}
export function hasVerifiedNightHours(place: Restaurant) {
  return hasNightHours(verifiedDetails(place));
}
