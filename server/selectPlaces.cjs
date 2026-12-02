// Farthest-point sampling spreads markers across the current viewport.
// Distances use viewport fractions so the spacing adapts when zooming.
module.exports = function selectPlaces(places, bounds, limit = 100) {
  const [west,south,east,north] = bounds;
  const candidates = [...places].sort((a,b) => a.id.localeCompare(b.id)).map(place => ({
    place,
    x:(place.lng-west)/(east-west),
    y:(place.lat-south)/(north-south),
    nearest:Infinity,
  }));
  let next = candidates.reduce((best,item) =>
    (item.x-0.5)**2 + (item.y-0.5)**2 < (best.x-0.5)**2 + (best.y-0.5)**2 ? item : best,
    candidates[0]);
  const selected = [];
  while (next && selected.length < limit) {
    selected.push(next.place);
    next.nearest = -1;
    let farthest;
    for (const candidate of candidates) {
      if (candidate.nearest < 0) continue;
      const distance = (candidate.x-next.x)**2 + (candidate.y-next.y)**2;
      candidate.nearest = Math.min(candidate.nearest,distance);
      if (!farthest || candidate.nearest > farthest.nearest) farthest = candidate;
    }
    // Avoid stacking markers at identical or nearly identical locations.
    next = farthest && farthest.nearest >= 0.035**2 ? farthest : undefined;
  }
  return selected;
};
