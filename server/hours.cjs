const records = [...require('../data/verified-hours.json'), ...require('../data/tourism-hours.json')];

function normalizedName(value) {
  return value.normalize('NFKC').replace(/주식회사|\(주\)|한국|유한회사|[\s·ㆍ.,()]/g,'').toLowerCase();
}
function normalizedAddress(value) {
  const regions = {'서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천',
    '광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종',
    '경기도':'경기','강원특별자치도':'강원','강원도':'강원','충청북도':'충북','충청남도':'충남',
    '전북특별자치도':'전북','전라북도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주'};
  const address = value.trim().replace(/^\d{5,6}(?:-\d{3})?\s+/, '').replace(/^[가-힣]+(?:특별시|광역시|특별자치시|특별자치도|도)\s/,region => (regions[region.trim()] || region.trim())+' ');
  return (address.match(/^(.+?(?:로|길|동|리|가)\s+\d+(?:-\d+)?)/)?.[1] || address).replace(/\s/g,'');
}
const addressIndex = new Map();
for (const record of records) {
  for (const address of record.addresses) {
    const key = normalizedAddress(address);
    const entries = addressIndex.get(key) || [];
    if (!entries.includes(record)) entries.push(record);
    addressIndex.set(key,entries);
  }
}
function findHours(place) {
  const name = normalizedName(place.name);
  const matches = (addressIndex.get(normalizedAddress(place.address)) || []).filter(record =>
    record.names.some(alias => normalizedName(alias) === name) ||
    name.startsWith(normalizedName(record.brand)));
  const direct = matches.filter(record => !record.referenceOnly);
  if (direct.length === 1) return direct[0];
  if (direct.length > 1) return undefined;
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) {
    const schedules = [...new Set(matches.map(record=>record.schedule))];
    return schedules.length === 1 ? matches[0] :
      {...matches[0],schedule:schedules.join(' / '),week:Array.from({length:7},()=>[]),
        note:'관광자료의 영업시간 안내가 서로 달라 확인이 필요합니다.'};
  }
  return undefined;
}

function hasNightHours(record) {
  return !!record && !record.suspended && !record.note &&
    record.week.some(periods => periods.some(([open,close]) =>
      open !== close && (close < open || open < '05:00' || close > '18:00')));
}

function businessStatus(record, now = new Date()) {
  if (!record) return '영업 정보 미확인';
  if (record.suspended) return '임시 휴무';
  if (record.sourceDate) return record.sourceDate.slice(0,4)+'년 자료 · 재확인 필요';
  if (record.note) return '영업시간 확인 필요';
  if (record.referenceOnly) return '관광정보 기준 · 방문 전 확인';
  const local = new Date(now.getTime() + 9*60*60*1000);
  const day = local.getUTCDay(), clock = local.toISOString().slice(11,16);
  const today = record.week[day], yesterday = record.week[(day+6)%7];
  if (yesterday.some(([open,close]) => close < open && clock < close) ||
      today.some(([open,close]) => open <= clock && (close < open || clock < close))) return '영업 중';
  if (!today.length) return '정기 휴무';
  if (today.some(([open]) => open <= clock) && today.some(([open]) => open > clock)) return '휴게 시간';
  return '영업 종료';
}

function enrichPlaces(places,bounds) {
  const matched = new Set();
  const enriched = places.map(place => {
    const hours = findHours(place);
    if (hours) matched.add(hours.id);
    return hours ? {...place,hours} : place;
  });
  const [west,south,east,north] = bounds;
  for (const record of records) {
    if (matched.has(record.id) || !Number.isFinite(record.lat) || !Number.isFinite(record.lng) ||
        record.lat < south || record.lat > north || record.lng < west || record.lng > east) continue;
    enriched.push({id:'official:'+record.id,name:record.names[0],address:record.addresses[0],
      lat:record.lat,lng:record.lng,category:'서양식 > 햄버거',hours:record,searchNames:record.names});
  }
  return enriched;
}
module.exports = {findHours,hasNightHours,businessStatus,enrichPlaces};
