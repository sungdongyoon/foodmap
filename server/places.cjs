const attachHistoricalHours = require('./historicalHours.cjs');
const {enrichPlaces,hasNightHours} = require('./hours.cjs');
const selectPlaces = require('./selectPlaces.cjs');

// Development uses Metro's origin so a phone on the same LAN can reach this route.
async function searchPlaces(req, res, next) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/api/places') return next();
  const send = (status, body) => {
    res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'GET') return send(405, {error:'GET 요청만 지원합니다.'});
  const raw = url.searchParams.get('rect') || '';
  const bounds = raw.split(',').map(Number);
  const [west,south,east,north] = bounds;
  if (bounds.length !== 4 || !bounds.every(Number.isFinite) || west < -180 || east > 180 ||
      south < -90 || north > 90 || west >= east || south >= north) return send(400,{error:'지도 영역을 확인해 주세요.'});
  const key = process.env.DATA_GO_KR_SERVICE_KEY;
  if (!key) return send(503,{error:'음식점 검색에 필요한 공공데이터포털 인증키를 설정해 주세요.'});
  if (east-west>0.1 || north-south>0.1) return send(422,{error:'음식점을 보려면 지도를 조금 더 확대해 주세요.'});
  const terms = (url.searchParams.get('q') || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  try {
    const places = await loadArea(raw, key);
    const matches = attachHistoricalHours(enrichPlaces(places,bounds)).filter(place => {
      const text = (place.searchNames.join(' ') + ' ' + place.category + ' ' + place.address).toLowerCase();
      return (url.searchParams.get('night') !== '1' || hasNightHours(place.hours)) && terms.every(term => (aliases[term] || [term]).some(word => text.includes(word)));
    });
    const selected = selectPlaces(matches,bounds);
    send(200,{places:selected.map(({searchNames, ...place}) => place),source:'소상공인시장진흥공단 상가(상권)정보'});
  } catch (error) {
    send(502,{error:error instanceof ProviderError ? error.message : '공공데이터포털에 연결하지 못했어요.'});
  }
}
module.exports = searchPlaces;

class ProviderError extends Error {}
const aliases = Object.assign(Object.create(null), {
  양식:['양식','서양식','경양식','이탈리아식','프랑스식'], 중식:['중식','중국'],
  일식:['일식','일본','초밥','스시'], 초밥:['초밥','스시'], 햄버거:['햄버거','버거'],
  치킨:['치킨','통닭'],
});
const cache = new Map();
async function loadArea(rect,key) {
  const entry = cache.get(rect);
  if (entry && entry.expires>Date.now()) return entry.request;
  const request = fetchArea(rect,key);
  cache.set(rect,{request,expires:Date.now()+300000});
  if (cache.size>32) cache.delete(cache.keys().next().value);
  try { return await request; }
  catch (error) { if (cache.get(rect)?.request===request) cache.delete(rect); throw error; }
}

// The provider can issue several business IDs for one storefront.
function storefrontKey(row, place) {
  if (!place.address) return place.id;
  const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  let brand = normalize(row.bizesNm).replace(/^(?:주식회사|\(주\))|(?:주식회사|\(주\))$/g,'');
  const branch = normalize(row.brchNm);
  // Country-prefixed corporate names are only folded with explicit branch and location evidence.
  if ((branch || brand.endsWith('점')) && /^한국.{3,}/u.test(brand)) brand = brand.slice(2);
  const name = branch && !brand.endsWith(branch) ? brand + branch : brand;
  return JSON.stringify([
    name, normalize(place.address),
  ]);
}

async function fetchArea(rect,key) {
  const [minx,miny,maxx,maxy] = rect.split(',');
  const params = new URLSearchParams({minx,miny,maxx,maxy,serviceKey:decodeURIComponent(key.trim()),indsLclsCd:'I2',type:'json',numOfRows:'500'});
  const places = new Map();
  let received = 0;
  for (let page=1; page<=10; page++) {
    params.set('pageNo',String(page));
    const response = await fetch('https://apis.data.go.kr/B553077/api/open/sdsc2/storeListInRectangle?'+params,
      {signal:AbortSignal.timeout(10000)});
    if ([401,403].includes(response.status)) throw new ProviderError('공공데이터포털 인증키와 상가정보 API 활용신청 상태를 확인해 주세요.');
    if (response.status===429) throw new ProviderError('공공데이터포털 호출 한도에 도달했어요.');
    if (!response.ok) throw new ProviderError('음식점 데이터를 가져오지 못했어요.');
    const data = await response.json();
    const {header,body} = data.response || data;
    const code = String(header?.resultCode);
    if (code==='03') break;
    if (!['00','0'].includes(code)) throw new ProviderError('상가정보 API 인증 또는 응답 상태를 확인해 주세요.');
    const rows = body?.items;
    if (!Array.isArray(rows)) throw new ProviderError('상가정보 API 응답 형식을 확인해 주세요.');
    for (const row of rows) {
      const lat=Number(row.lat), lng=Number(row.lon);
      if (!row.bizesId || !row.bizesNm || !row.lat || !row.lon || !(lat>=+miny && lat<=+maxy && lng>=+minx && lng<=+maxx)) continue;
      const id=String(row.bizesId);
      const name=[row.bizesNm,row.brchNm].filter(Boolean).join(' ');
      const place = {id,name,lat,lng,address:row.rdnmAdr || row.lnoAdr || '',
        category:[row.indsMclsNm,row.indsSclsNm].filter(Boolean).join(' > ')};
      const storefront = storefrontKey(row,place);
      const units = places.get(storefront) || new Map();
      const unit = [row.dongNo,row.flrNo,row.hoNo].map(value => String(value ?? '').trim());
      const unitKey = JSON.stringify(unit);
      const existing = units.get(unitKey);
      const searchNames = existing?.searchNames ?? [];
      if (!searchNames.includes(name)) searchNames.push(name);
      if (!existing || name.length < existing.name.length ||
          (name.length === existing.name.length && id < existing.id)) {
        units.set(unitKey,{...place,searchNames,unit});
      }
      places.set(storefront,units);
    }
    received+=rows.length;
    if (!rows.length || received>=Number(body.totalCount)) break;
    if (page===10) throw new ProviderError('음식점이 많은 지역이에요. 지도를 확대해 주세요.');
  }
  const result = [];
  for (const units of places.values()) {
    const entries = [...units.values()];
    for (const entry of entries) {
      // Absorb missing unit details only when exactly one more specific record fits.
      const candidates = entries.filter(other => other !== entry &&
        entry.unit.every((value,index) => !value || value === other.unit[index]));
      if (candidates.length === 1) {
        candidates[0].searchNames.push(...entry.searchNames);
      } else {
        const {unit, ...place} = entry;
        result.push(place);
      }
    }
  }
  return result;
}
