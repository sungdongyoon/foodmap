export interface VerifiedHours {
  sourceDate?:string;
  sourceName?:string;
  referenceOnly?:boolean;
  id:string;
  brand:string;
  names:string[];
  addresses:string[];
  phone:string;
  schedule:string;
  week:[string,string][][];
  note:string;
  suspended:boolean;
  source:string;
  checked:string;
}
export function findHours(place:{name:string;address:string}):VerifiedHours | undefined;
export function hasNightHours(record:VerifiedHours | undefined):boolean;
export function businessStatus(record:VerifiedHours | undefined,now?:Date):string;
