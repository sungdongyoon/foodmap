// Historical operating hours are only displayed as dated reference information.
const rows = require('../data/historical-seoul-hours.json');
const normalize = value => value.normalize('NFKC').replace(/[\s·ㆍ.,()]/g,'').toLowerCase();
const index = new Map();
for (const row of rows) {
  const name = normalize(row[1]);
  const group = index.get(name) || [];
  group.push(row);
  index.set(name,group);
}

module.exports = function attachHistoricalHours(places) {
  const matches = new Map();
  const uses = new Map();
  for (const place of places) {
    if (place.hours) continue;
    const candidates = (index.get(normalize(place.name)) || []).filter(row => {
      if (!place.address.includes(row[2])) return false;
      const north = (place.lat-row[3])*111195;
      const east = (place.lng-row[4])*111195*Math.cos(row[3]*Math.PI/180);
      return Math.abs(Math.hypot(north,east)-row[5]) <= 40;
    });
    if (candidates.length !== 1) continue;
    const row = candidates[0];
    matches.set(place.id,row);
    uses.set(row[0],(uses.get(row[0]) || 0)+1);
  }
  return places.map(place => {
    const row = matches.get(place.id);
    if (!row || uses.get(row[0]) !== 1) return place;
    return {...place,hours:{
      id:'seoul-2023:'+row[0],brand:row[1],names:[row[1]],addresses:[place.address],
      phone:'',schedule:row[6],week:Array.from({length:7},()=>[]),
      note:row[7] ? '당시 휴무 안내 · '+row[7] : '',
      suspended:false,source:'https://www.data.go.kr/data/15098046/fileData.do',
      sourceName:'서울관광재단 식당운영정보',sourceDate:'2023-01-11',
      checked:'2026-12-02',referenceOnly:true,
    }};
  });
};
