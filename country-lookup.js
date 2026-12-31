/**
 * Verum Omnis: which country a position is in, worked out on this device.
 *
 * The founder (31 December 2026): the check of case law must be global, and the GPS
 * coordinates tell the AI the jurisdiction. The coordinates never leave the device
 * (ENGINE.md 13.15); only the name of the country does. No geocoding service is asked.
 *
 * Borders: Natural Earth 1:50m (public domain), as packed in world-atlas 2.0.2 (ISC),
 * served from /vendor/countries-50m.json and fetched only when a position was shared.
 * The borders are simplified, so close to a border the country typed in the case
 * details decides, not this file.
 */
(function (root) {
  'use strict';
  var FULL = { 'Dem. Rep. Congo': 'Democratic Republic of the Congo', 'Central African Rep.': 'Central African Republic', 'S. Sudan': 'South Sudan', 'W. Sahara': 'Western Sahara',
    'Eq. Guinea': 'Equatorial Guinea', 'Bosnia and Herz.': 'Bosnia and Herzegovina', 'Dominican Rep.': 'Dominican Republic', 'Solomon Is.': 'Solomon Islands', 'Marshall Is.': 'Marshall Islands',
    'Cayman Is.': 'Cayman Islands', 'British Virgin Is.': 'British Virgin Islands', 'U.S. Virgin Is.': 'United States Virgin Islands', 'Turks and Caicos Is.': 'Turks and Caicos Islands',
    'St. Vin. and Gren.': 'Saint Vincent and the Grenadines', 'St. Kitts and Nevis': 'Saint Kitts and Nevis', 'Antigua and Barb.': 'Antigua and Barbuda', 'Faeroe Is.': 'Faroe Islands',
    'Falkland Is.': 'Falkland Islands', 'Cook Is.': 'Cook Islands', 'N. Mariana Is.': 'Northern Mariana Islands', 'Fr. Polynesia': 'French Polynesia', 'N. Cyprus': 'Northern Cyprus' };
  var SEA_KM = 40; // a pier or a simplified coastline: the nearest country within this distance

  function decode(topology) {
    var k = topology.transform.scale, t = topology.transform.translate;
    var arcs = topology.arcs.map(function (arc) {
      var x = 0, y = 0;
      return arc.map(function (p) { x += p[0]; y += p[1]; return [x * k[0] + t[0], y * k[1] + t[1]]; });
    });
    function ring(ids) {
      var out = [];
      ids.forEach(function (id) {
        var a = id < 0 ? arcs[~id].slice().reverse() : arcs[id];
        out = out.concat(out.length ? a.slice(1) : a);
      });
      return out;
    }
    return topology.objects.countries.geometries.map(function (g) {
      var polys = g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : [];
      var name = g.properties.name;
      return { name: FULL[name] || name, polygons: polys.map(function (p) { return p.map(ring); }) };
    });
  }
  function inRing(r, x, y) {
    var inside = false;
    for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
      if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) inside = !inside;
    }
    return inside;
  }
  function kmToRing(r, x, y) {
    var best = Infinity, kx = 111.32 * Math.cos(y * Math.PI / 180), ky = 110.57;
    for (var i = 1; i < r.length; i++) {
      var ax = (r[i - 1][0] - x) * kx, ay = (r[i - 1][1] - y) * ky, bx = (r[i][0] - x) * kx, by = (r[i][1] - y) * ky;
      var dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy, s = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
      var px = ax + s * dx, py = ay + s * dy, d = Math.sqrt(px * px + py * py);
      if (d < best) best = d;
    }
    return best;
  }
  // The name of the country, or '' when the position is not a position or is out at sea.
  function countryAt(countries, lat, lng) {
    if (lat === null || lng === null || lat === '' || lng === '') return '';
    var y = Number(lat), x = Number(lng);
    if (!isFinite(y) || !isFinite(x) || Math.abs(y) > 90 || Math.abs(x) > 180) return '';
    var near = '', best = SEA_KM, i;
    for (i = 0; i < countries.length; i++) {
      if (countries[i].polygons.some(function (p) { return inRing(p[0], x, y) && !p.slice(1).some(function (h) { return inRing(h, x, y); }); })) return countries[i].name;
    }
    for (i = 0; i < countries.length; i++) countries[i].polygons.forEach(function (p) {
      var d = kmToRing(p[0], x, y);
      if (d < best) { best = d; near = countries[i].name; }
    });
    return near;
  }
  var loaded = null;
  // Fetches the borders once. A failure is not an error of the scan: the answer is ''.
  function lookup(lat, lng) {
    if (!loaded) {
      loaded = fetch('/vendor/countries-50m.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(decode);
      loaded.catch(function () { loaded = null; });
    }
    return loaded.then(function (c) { return countryAt(c, lat, lng); }, function () { return ''; });
  }
  var api = { decode: decode, countryAt: countryAt, lookup: lookup };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.VoCountry = api;
})(typeof window !== 'undefined' ? window : null);
