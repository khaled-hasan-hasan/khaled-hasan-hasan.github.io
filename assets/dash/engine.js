// Holds every row of the shop's file and answers the dashboard's questions.
// It runs in a worker in the browser, and in Node.js for the tests. It never talks to the network.
//
//   const shop = open(arrayBuffer);
//   shop.look({ from: 12, to: 23 })                 the overview, December 2010 to November 2011
//   shop.look({ from: 23, to: 23, country: 3 })     one month, one country
//
// Money is kept as whole thousandths of a pound, so sums are exact.

export const MONTHS = 25; // December 2009 is month 0, December 2011 is month 24
export const DAYS = 739; // 1 December 2009 is day 0, 9 December 2011 is day 738
const CUT = 374; // The file stops on 9 December 2011, so December 2010 is compared up to the 9th as well
const START = 24119, BASE = Date.UTC(2009, 11, 1);
export const SIZES = [0, 100e3, 250e3, 500e3, 1000e3, 5000e3, Infinity];
export const PRICES = [0, 1e3, 2.5e3, 5e3, 10e3, 25e3, Infinity];
/** The bars of the small chart with the order values: up to £10, to £20, to £50 and so on. */
export const BINS = [0, 10e3, 20e3, 50e3, 100e3, 200e3, 500e3, 1e6, 2e6, 5e6, 10e6, Infinity];
/** Mistakes that can be put back in: bits of state.with. */
export const WITH = { both: 1, repeat: 2, fees: 4, cancelled: 8 };
const utf8 = new TextDecoder();

/** Reads the packed file. The order of the columns is in its header. */
export function open(buffer) {
  const size = new DataView(buffer).getUint32(0, true), head = JSON.parse(utf8.decode(new Uint8Array(buffer, 4, size)));
  let at = 4 + size;
  const part = {};
  for (const [name, n] of Object.entries(head.cols)) { part[name] = new Uint8Array(buffer, at, n); at += n; }
  // Numbers are stored in as few bytes as they need, seven bits in each. Some columns hold steps from the value before.
  const read = (b, n, signed, steps) => {
    const out = new Int32Array(n);
    let p = 0, last = 0;
    for (let i = 0; i < n; i++) {
      let v = 0, s = 1, c;
      do { c = b[p++]; v += (c & 127) * s; s *= 128; } while (c > 127);
      if (signed) v = v % 2 ? -(v + 1) / 2 : v / 2;
      out[i] = last = steps ? last + v : v;
    }
    return out;
  };
  const N = head.rows, C = head.chunks, P = head.products.length;
  const time = read(part.time, C, true, true), lines = read(part.lines, C);
  const cust = new Int32Array(C), inv = new Int32Array(C), start = new Int32Array(C + 1);
  for (let c = 0, k = -1, i = -1; c < C; c++) { k += part.newCust[c]; i += part.newInv[c]; cust[c] = k; inv[c] = i; start[c + 1] = start[c] + lines[c]; }
  const product = new Uint16Array(N), step = read(part.product, N);
  for (let c = 0; c < C; c++) for (let l = start[c], p = 0; l < start[c + 1]; l++) product[l] = p += step[l];
  const priceN = read(part.priceN, P), prices = read(part.price, priceN.reduce((a, b) => a + b, 0), true), from = new Int32Array(P);
  for (let p = 1; p < P; p++) from[p] = from[p - 1] + priceN[p - 1];
  const qty = read(part.qty, N, true), rank = read(part.rank, N), price = new Int32Array(N), amount = new Int32Array(N);
  for (let l = 0; l < N; l++) { price[l] = prices[from[product[l]] + rank[l]]; amount[l] = price[l] * qty[l]; }
  return new Shop({ head, time, cust, inv, start, country: part.country, product, qty, price, amount, kind: part.kind, custNo: read(part.custNo, head.customers, true, true) });
}

const set = v => v !== undefined && v !== null && v !== '';
const list = a => Array.from(a);
const firstDay = m => Math.round((Date.UTC(2009, 11 + m, 1) - BASE) / 864e5);
/** The days on which the running total of a period is drawn: 31 at most, and the last day of the period is always one of them. */
export const stops = s => { const a = firstDay(s.from), n = Math.min(DAYS, firstDay(s.to + 1)) - a, k = Math.min(31, n); return Array.from({ length: k }, (_, j) => a + Math.floor(((j + 1) * n) / k) - 1); };
const blank = () => ({ net: 0, sold: 0, gone: 0, units: 0, orders: 0, buyers: 0, none: 0, rows: 0 });

class Shop {
  constructor(d) {
    Object.assign(this, d);
    this.countries = d.head.countries; this.products = d.head.products; this.groups = d.head.groups; this.groupNames = d.head.groupNames;
    const C = d.head.chunks, t = new Date(0);
    this.month = new Uint8Array(C); this.day = new Uint16Array(C); this.week = new Uint8Array(C); this.hour = new Uint8Array(C);
    for (let c = 0; c < C; c++) {
      t.setTime(BASE + this.time[c] * 60000);
      this.month[c] = t.getUTCFullYear() * 12 + t.getUTCMonth() - START;
      this.day[c] = Math.floor(this.time[c] / 1440); this.week[c] = (t.getUTCDay() + 6) % 7; this.hour[c] = t.getUTCHours();
    }
    // What each order sold, and the month in which each customer first bought. Always from the checked rows.
    const worth = (this.worth = new Float64Array(d.head.invoices)), first = (this.first = new Uint8Array(d.head.customers).fill(255));
    for (let c = 0; c < C; c++) {
      let s = 0;
      for (let l = this.start[c]; l < this.start[c + 1]; l++) if (this.kind[l] === 0 && this.amount[l] > 0) s += this.amount[l];
      worth[this.inv[c]] += s;
      if (s && this.month[c] < first[this.cust[c]]) first[this.cust[c]] = this.month[c];
    }
    // Which part of the bill a line belongs to when it is not a product
    this.part = this.products.map(([code]) => (['POST', 'DOT', 'C2', 'C3'].includes(code) ? 1 : code === 'AMAZONFEE' ? 2 : 3));
  }

  /** The orders that pass the filters about where, when and who. The period is not looked at here. */
  orders(s) {
    const { country, week, hour, cust, inv, month, worth, first } = this, C = this.head.chunks, out = new Uint8Array(C);
    const a = set(s.country), b = set(s.week), d = set(s.hour), e = set(s.who), f = set(s.size), g = set(s.customer), lo = SIZES[s.size], hi = SIZES[s.size + 1];
    for (let c = 0; c < C; c++) {
      if ((a && country[c] !== s.country) || (b && week[c] !== s.week) || (d && hour[c] !== s.hour) || (g && cust[c] !== s.customer)) continue;
      if (e && (cust[c] === 0 ? 'none' : first[cust[c]] === month[c] ? 'new' : 'back') !== s.who) continue;
      if (f && !(worth[inv[c]] > lo && worth[inv[c]] <= hi)) continue;
      out[c] = 1;
    }
    return out;
  }
  /** One test for a line: its product, its price and why it is in the file. */
  lines(s) {
    const P = this.products.length, ok = new Uint8Array(P).fill(1), w = s.with | 0;
    if (set(s.group)) for (let p = 0; p < P; p++) if (this.groups[p] !== s.group) ok[p] = 0;
    if (set(s.product)) for (let p = 0; p < P; p++) if (p !== s.product) ok[p] = 0;
    return { ok, kinds: [1, w & 1, w & 2 ? 1 : 0, w & 4 ? 1 : 0], lo: set(s.price) ? PRICES[s.price] : -Infinity, hi: set(s.price) ? PRICES[s.price + 1] : Infinity, every: !!(w & 8) };
  }
  /** 1 = in the chosen period, 2 = in the same months a year before, 3 = in both (when 13 months are chosen), 0 = outside. */
  spans(s) {
    const back = s.from >= 12 ? 12 : 0;
    return { back, of: c => { const m = this.month[c]; return (m >= s.from && m <= s.to ? 1 : 0) + (back && m >= s.from - 12 && m <= s.to - 12 && !(s.to === 24 && m === 12 && this.day[c] >= CUT) ? 2 : 0); } };
  }

  look(s) {
    // A chart that was pressed keeps its other bars, so its own choice is left out when they are counted
    const without = (...keys) => (keys.some(k => set(s[k])) ? this.count({ ...s, ...Object.fromEntries(keys.map(k => [k, null])) }) : null);
    const land = without('country'), pile = without('group'), time = without('week', 'hour'), day = set(s.hour) ? without('week') : time, shop = without('product'), r = this.count(s); // the tables of products belong to the last count
    return { ...r, countries: (land ?? r).countries, groups: (pile ?? r).groups, heat: (time ?? r).heat, weeks: (day ?? r).weeks, cards: this.cards(s), whole: { net: (shop ?? r).now.net, months: (shop ?? r).months.net, best: (shop ?? r).best } };
  }
  count(s) {
    const { start, month, day, week, hour, country, cust, inv, first, product, qty, price, amount, kind } = this;
    const C = this.head.chunks, P = this.products.length, K = this.countries.length, pass = this.orders(s), { ok, kinds, lo, hi, every } = this.lines(s), { back, of } = this.spans(s);
    const M = (n = MONTHS) => new Float64Array(n), none = n => new Int32Array(n).fill(-1);
    const net = M(), sold = M(), gone = M(), units = M(), orders = M(), buyers = M(), who = [M(), M(), M()], oM = none(MONTHS), bM = none(MONTHS);
    const pm = M(P * MONTHS), pWas = M(P), po = new Int32Array(P), poWas = new Int32Array(P), pu = M(P), pg = M(P), oP = none(P), oPw = none(P);
    const kNow = M(K), kWas = M(K), ko = new Int32Array(K), kb = new Int32Array(K), oK = none(K), bK = none(K);
    const hNet = M(168), hOrders = M(168), oH = none(168), dNet = M(DAYS), dOrders = M(DAYS), oD = none(DAYS);
    const now = blank(), was = blank(), both = [[1, now], [2, was]], oT = [0, -1, -1], bT = [0, -1, -1];
    const weeks = M(7), oW = none(7), values = []; // orders by weekday, and what each order of the period sold
    let known = 0, once = 0, stayed = 0, many = 0; // customers who had bought before the period, who ordered once, who bought the year before too
    for (let c = 0; c < C; c++) {
      if (!pass[c]) continue;
      const m = month[c], k = country[c], u = cust[c], i = inv[c], span = of(c);
      let n = 0, a = 0, g = 0, q = 0, r = 0;
      for (let l = start[c], e = start[c + 1]; l < e; l++) {
        const p = product[l];
        if (!kinds[kind[l]] || !ok[p] || !(price[l] > lo && price[l] <= hi)) continue;
        const v = amount[l];
        r++; n += v;
        if (v > 0) a += v; else g -= v;
        if (v !== 0 || every) q += qty[l];
        pm[p * MONTHS + m] += v;
        if (span & 1) { if (v !== 0 || every) pu[p] += qty[l]; if (v < 0) pg[p] -= v; if (v > 0 && oP[p] !== i) { oP[p] = i; po[p]++; } }
        if (span & 2) { pWas[p] += v; if (v > 0 && oPw[p] !== i) { oPw[p] = i; poWas[p]++; } }
      }
      if (!r) continue;
      const any = a > 0 || every;
      net[m] += n; sold[m] += a; gone[m] += g; units[m] += q; who[u === 0 ? 2 : first[u] === m ? 0 : 1][m] += n;
      dNet[day[c]] += n;
      // An invoice can carry two times, so an order is counted once in each month, day, hour or country it touches
      if (any) {
        if (oM[m] !== i) { oM[m] = i; orders[m]++; }
        if (oD[day[c]] !== i) { oD[day[c]] = i; dOrders[day[c]]++; }
        if (u !== 0 && bM[m] !== u) { bM[m] = u; buyers[m]++; }
      }
      for (const [part, t] of both) {
        if (!(span & part)) continue;
        t.net += n; t.sold += a; t.gone += g; t.units += q; t.rows += r;
        if (u === 0) t.none += n;
        if (!any) continue;
        const order = oT[part] !== i, buyer = u !== 0 && bT[part] !== u;
        if (order) { oT[part] = i; t.orders++; }
        if (buyer) { bT[part] = u; t.buyers++; }
        if (part === 1) {
          if (order) values.push(0);
          values[values.length - 1] += a;
          if (oW[week[c]] !== i) { oW[week[c]] = i; weeks[week[c]]++; }
          if (buyer) { if (many === 1) once++; many = 0; if (first[u] < s.from) known++; }
          if (order && u !== 0) many++;
        }
        if (buyer && bT[1] === bT[2]) stayed++;
      }
      if (span & 2) kWas[k] += n;
      if (!(span & 1)) continue;
      const h = week[c] * 24 + hour[c];
      kNow[k] += n; hNet[h] += n;
      if (any) { if (oH[h] !== i) { oH[h] = i; hOrders[h]++; } if (oK[k] !== i) { oK[k] = i; ko[k]++; } if (u !== 0 && bK[k] !== u) { bK[k] = u; kb[k]++; } }
    }
    if (many === 1) once++;
    const pNow = M(P);
    for (let p = 0; p < P; p++) for (let m = s.from; m <= s.to; m++) pNow[p] += pm[p * MONTHS + m];
    this.last = { pNow, pWas, po, poWas, pu, pg, pm, dNet, values, known, once, stayed, back };
    const best = Array.from({ length: MONTHS }, (_, m) => {
      const top = [];
      for (let p = 0; p < P; p++) { const v = pm[p * MONTHS + m]; if (v > 0 && (top.length < 4 || v > top[3][1])) { top.push([p, v]); top.sort((x, y) => y[1] - x[1] || x[0] - y[0]); top.length = Math.min(4, top.length); } }
      return top;
    });
    const groups = this.groupNames.map((_, g) => [g, 0, 0]);
    for (let p = 0; p < P; p++) { groups[this.groups[p]][1] += pNow[p]; groups[this.groups[p]][2] += pWas[p]; }
    const all = this.rank();
    return {
      from: s.from, to: s.to, back, now, was: back ? was : null,
      months: { net: list(net), sold: list(sold), gone: list(gone), units: list(units), orders: list(orders), buyers: list(buyers), who: who.map(list) },
      days: { net: list(dNet), orders: list(dOrders) }, heat: { net: list(hNet), orders: list(hOrders) }, weeks: list(weeks),
      best, groups, countries: list(kNow).map((v, k) => [k, v, kWas[k], ko[k], kb[k]]).filter(x => x[1] || x[2]).sort((a, b) => b[1] - a[1] || a[0] - b[0]),
      top: all.slice(0, 8), movers: back ? this.movers(all, 8) : null,
    };
  }

  /** The small charts of the headline cards, from the last count. */
  cards(s) {
    const { values, known, once, stayed, pu } = this.last, v = Float64Array.from(values).sort(), n = v.length, bins = BINS.slice(1).fill(0), most = [];
    for (const x of v) { let b = 0; while (x > BINS[b + 1]) b++; bins[b]++; }
    for (let p = 0; p < pu.length; p++) if (pu[p] > 0 && (most.length < 3 || pu[p] > most[2][1])) { most.push([p, pu[p]]); most.sort((x, y) => y[1] - x[1] || x[0] - y[0]); most.length = Math.min(3, most.length); }
    return { bins, middle: n ? (v[(n - 1) >> 1] + v[n >> 1]) / 2 : null, known, once, stayed, most, pace: this.pace(s) };
  }
  /** The sales of the period added up day by day, next to the year before.
   *  since: the first day of the lead, or of the gap, that holds to the end. -1 when it was never the other way round.
   *  half: without a year before, the day on which half of the sales were reached. */
  pace(s) {
    const { dNet, back } = this.last, days = stops(s), a = firstDay(s.from), n = days[days.length - 1] - a + 1, now = new Float64Array(n), was = new Float64Array(n), at = v => days.map(d => v[d - a]);
    for (let d = 0, x = 0, y = 0; d < n; d++) { now[d] = x += dNet[a + d]; if (back) was[d] = y += dNet[a + d - 365]; }
    let since = -1, half = null;
    if (back) {
      const side = d => Math.sign(now[d] - was[d]); let d = n - 1;
      while (d >= 0 && side(d) === side(n - 1)) d--;
      for (let e = 0; e <= d; e++) if (side(e)) { since = a + d + 1; break; }
    } else if (now[n - 1] > 0) half = a + now.findIndex(x => x >= now[n - 1] / 2);
    return { days, now: at(now), was: back ? at(was) : null, since, half };
  }

  /** Products of the last look, best first: [product, sales, a year before, orders, units, cancelled, orders a year before]. */
  rank() {
    const { pNow, pWas, po, poWas, pu, pg } = this.last, out = [];
    for (let p = 0; p < pNow.length; p++) if (pNow[p] || pWas[p] || po[p]) out.push([p, pNow[p], pWas[p], po[p], pu[p], pg[p], poWas[p]]);
    return out.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  }
  /** Products that gained and lost most against the year before. */
  movers(all = this.rank(), n = 8) {
    const d = all.map(r => [r[0], r[1] - r[2], r[1], r[2]]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    return { up: d.slice(0, n).filter(r => r[1] > 0), down: d.slice(-n).reverse().filter(r => r[1] < 0) };
  }
  /** A page of the product table. Searches names and codes. */
  table({ find = '', by = 'net', up = false, page = 0, size = 10 } = {}) {
    const words = find.toUpperCase().split(/\s+/).filter(Boolean), { pm } = this.last;
    const value = { net: r => r[1], was: r => r[2], orders: r => r[3], units: r => r[4], gone: r => (r[1] + r[5] > 0 ? r[5] / (r[1] + r[5]) : 0), change: r => (r[2] > 0 ? r[1] / r[2] - 1 : -Infinity), diff: r => r[1] - r[2] }[by];
    let all = this.rank();
    if (words.length) all = all.filter(([p]) => { const t = this.products[p].join(' ').toUpperCase(); return words.every(w => t.includes(w)); });
    if (value) all.sort((a, b) => ((up ? 1 : -1) * (value(a) - value(b)) || a[0] - b[0]));
    else all.sort((a, b) => this.products[a[0]][1].localeCompare(this.products[b[0]][1]) * (up ? -1 : 1));
    page = Math.max(0, Math.min(page, Math.ceil(all.length / size) - 1));
    return { count: all.length, page, size, find, by, up, rows: all.slice(page * size, (page + 1) * size).map(r => [...r, list(pm.subarray(r[0] * MONTHS, r[0] * MONTHS + MONTHS))]) };
  }

  /** One product: its months, its countries and what lands in the same order. The product filter itself is left out. */
  item(p, s) {
    const { start, month, country, inv, product, price, amount, qty, kind } = this, q = { ...s, product: null, group: null }, C = this.head.chunks, P = this.products.length, K = this.countries.length;
    const pass = this.orders(q), { kinds, lo, hi } = this.lines(q), { of } = this.spans(q);
    const net = new Float64Array(MONTHS), units = new Float64Array(MONTHS), where = new Float64Array(K), pair = new Int32Array(P), mark = new Int32Array(P).fill(-1), paid = new Map();
    let orders = 0, run = [], last = -1, has = false, firstDay = -1;
    const close = () => { if (has) { orders++; for (const x of run) pair[x]++; } run = []; has = false; };
    for (let c = 0; c < C; c++) {
      if (!pass[c]) continue;
      const span = of(c), i = inv[c];
      if (i !== last) { close(); last = i; }
      for (let l = start[c]; l < start[c + 1]; l++) {
        if (!kinds[kind[l]] || !(price[l] > lo && price[l] <= hi)) continue;
        const x = product[l], v = amount[l];
        if (x === p) {
          net[month[c]] += v; if (v !== 0) units[month[c]] += qty[l];
          if (span & 1) { where[country[c]] += v; if (v > 0) { has = true; paid.set(price[l], (paid.get(price[l]) ?? 0) + qty[l]); } }
          if (v > 0 && (firstDay < 0 || this.day[c] < firstDay)) firstDay = this.day[c];
        } else if (span & 1 && v > 0 && mark[x] !== i) { mark[x] = i; run.push(x); }
      }
    }
    close();
    const row = this.rank().find(r => r[0] === p) ?? [p, 0, 0, 0, 0, 0, 0];
    return {
      product: p, row, orders, first: firstDay, months: { net: list(net), units: list(units) },
      where: list(where).map((v, k) => [k, v]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5),
      pairs: list(pair).map((n, x) => [x, n]).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 6),
      prices: [...paid].sort((a, b) => a[0] - b[0]),
    };
  }

  /** The customers page. Orders without a customer number can't be followed, so they are left out.
   *  A choice of new or returning customers says who is looked at. Whether they came back is asked of all their orders. */
  people(s) {
    const { start, month, day, country, cust, inv, first, product, price, amount, kind, custNo } = this, C = this.head.chunks, N = this.head.customers;
    const pass = this.orders({ ...s, who: null }), mine = set(s.who) ? this.orders(s) : pass, { ok, kinds, lo, hi } = this.lines(s), { back, of } = this.spans(s);
    const again = new Uint8Array(N), now = new Float64Array(N), was = new Float64Array(N), orders = new Int32Array(N), ordersWas = new Int32Array(N), last = new Int32Array(N).fill(-1), lastEver = new Int32Array(N).fill(-1), home = new Uint8Array(N), oN = [0, -1, -1];
    const bought = new Uint8Array(N * MONTHS), start0 = new Uint8Array(N).fill(255);
    for (let c = 0; c < C; c++) {
      const u = cust[c];
      if (!pass[c] || u === 0) continue;
      let n = 0, a = 0;
      for (let l = start[c]; l < start[c + 1]; l++) if (kinds[kind[l]] && ok[product[l]] && price[l] > lo && price[l] <= hi) { const v = amount[l]; n += v; if (v > 0) a += v; }
      home[u] = country[c];
      const span = of(c);
      if (a > 0) { bought[u * MONTHS + month[c]] = 1; if (month[c] < start0[u]) start0[u] = month[c]; if (day[c] > lastEver[u]) lastEver[u] = day[c]; }
      if (span & 1 && a > 0) again[u] = 1;
      if (!mine[c]) continue;
      if (span & 1) { now[u] += n; if (a > 0) { if (day[c] > last[u]) last[u] = day[c]; if (oN[1] !== inv[c]) { oN[1] = inv[c]; orders[u]++; } } }
      if (span & 2) { was[u] += n; if (a > 0 && oN[2] !== inv[c]) { oN[2] = inv[c]; ordersWas[u]++; } }
    }
    const size = new Int32Array(MONTHS), stay = Array.from({ length: MONTHS }, () => new Int32Array(MONTHS));
    for (let u = 1; u < N; u++) { const f = start0[u]; if (f === 255) continue; size[f]++; for (let m = f; m < MONTHS; m++) if (bought[u * MONTHS + m]) stay[f][m - f]++; }
    const ids = []; for (let u = 1; u < N; u++) if (orders[u]) ids.push(u);
    ids.sort((a, b) => now[b] - now[a] || a - b);
    const total = ids.reduce((t, u) => t + now[u], 0), tenth = Math.round(ids.length / 10), often = [0, 0, 0, 0, 0], oftenNet = [0, 0, 0, 0, 0];
    for (const u of ids) { const b = orders[u] === 1 ? 0 : orders[u] === 2 ? 1 : orders[u] <= 5 ? 2 : orders[u] <= 10 ? 3 : 4; often[b]++; oftenNet[b] += now[u]; }
    const parts = Array.from({ length: 10 }, (_, d) => ids.slice(Math.round((ids.length * d) / 10), Math.round((ids.length * (d + 1)) / 10)).reduce((t, u) => t + now[u], 0));
    const quiet = []; let quietNet = 0; if (back) for (let u = 1; u < N; u++) if (ordersWas[u] && !again[u]) { quiet.push(u); quietNet += was[u]; }
    const show = u => [u, custNo[u], home[u], now[u], was[u], orders[u], ordersWas[u], last[u], lastEver[u], first[u]];
    let kept = 0, before = 0; if (back) for (let u = 1; u < N; u++) if (ordersWas[u]) { before++; if (again[u]) kept++; }
    return {
      back, count: ids.length, total, top: tenth ? ids.slice(0, tenth).reduce((t, u) => t + now[u], 0) / total : 0, tenth, parts, often, oftenNet, once: often[0], before, kept,
      cohorts: { size: list(size), stay: stay.map(list) }, best: ids.slice(0, 10).map(show), quiet: quiet.sort((a, b) => was[b] - was[a] || a - b).slice(0, 10).map(show), quietCount: quiet.length, quietNet,
    };
  }

  /** From the plain sum of the file to the checked total, in steps, for the chosen period and filters. */
  steps(s) {
    const { start, month, product, price, amount, kind, inv } = this, q = { ...s, with: 0 }, C = this.head.chunks, pass = this.orders(q), { ok, lo, hi } = this.lines(q), { of } = this.spans(q);
    const sum = { plain: 0, both: 0, repeat: 0, post: 0, amazon: 0, other: 0, net: 0 }, rows = { plain: 0, both: 0, repeat: 0, post: 0, amazon: 0, other: 0, net: 0 };
    const plain = new Float64Array(MONTHS), net = new Float64Array(MONTHS), invoices = new Set(), real = new Set(), names = ['', 'post', 'amazon', 'other'];
    for (let c = 0; c < C; c++) {
      if (!pass[c]) continue;
      const inside = of(c) & 1;
      for (let l = start[c]; l < start[c + 1]; l++) {
        if (!ok[product[l]] || !(price[l] > lo && price[l] <= hi)) continue;
        const v = amount[l], k = kind[l];
        plain[month[c]] += v; if (k === 0) net[month[c]] += v;
        if (!inside) continue;
        const name = k === 0 ? 'net' : k === 1 ? 'both' : k === 2 ? 'repeat' : names[this.part[product[l]]];
        sum.plain += v; rows.plain++; sum[name] += v; rows[name]++;
        invoices.add(inv[c]); if (k === 0 && v > 0) real.add(inv[c]);
      }
    }
    return { sum, rows, months: { plain: list(plain), net: list(net) }, invoices: invoices.size, orders: real.size };
  }
}
