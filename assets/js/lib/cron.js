/**
 * Standard five-field cron (Vixie / cronie flavour): parse, describe in
 * English, and list the next run times. Pure functions, no DOM: tested in
 * tests/cron.test.mjs.
 */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MACROS = {
    '@yearly': '0 0 1 1 *',
    '@annually': '0 0 1 1 *',
    '@monthly': '0 0 1 * *',
    '@weekly': '0 0 * * 0',
    '@daily': '0 0 * * *',
    '@midnight': '0 0 * * *',
    '@hourly': '0 * * * *',
};
const SPECS = [
    { name: 'minute', min: 0, max: 59 },
    { name: 'hour', min: 0, max: 23 },
    { name: 'day-of-month', min: 1, max: 31 },
    { name: 'month', min: 1, max: 12, names: MONTHS, nameBase: 1 },
    { name: 'day-of-week', min: 0, max: 7, names: DAYS, nameBase: 0 },
];
function parseValue(s, spec) {
    const low = s.toLowerCase();
    if (spec.names) {
        const i = spec.names.indexOf(low);
        if (i >= 0)
            return i + (spec.nameBase ?? 0);
    }
    if (!/^\d+$/.test(s))
        throw new Error(`“${s}” isn't a valid ${spec.name} value`);
    const n = Number(s);
    if (n < spec.min || n > spec.max)
        throw new Error(`${spec.name} ${n} is out of range (${spec.min}–${spec.max})`);
    return n;
}
export function parseField(raw, spec) {
    const values = new Set();
    for (const part of raw.split(',')) {
        if (!part)
            throw new Error(`Empty item in the ${spec.name} field`);
        const [range, stepText, extra] = part.split('/');
        if (extra !== undefined)
            throw new Error(`Too many “/” in “${part}”`);
        let step = 1;
        if (stepText !== undefined) {
            if (!/^\d+$/.test(stepText) || Number(stepText) === 0)
                throw new Error(`Step “${stepText}” must be a whole number above 0`);
            step = Number(stepText);
        }
        let lo;
        let hi;
        if (range === '*') {
            lo = spec.min;
            hi = spec.name === 'day-of-week' ? 6 : spec.max;
        }
        else if (range.includes('-')) {
            const [a, b, more] = range.split('-');
            if (more !== undefined || !a || !b)
                throw new Error(`“${range}” isn't a valid range`);
            lo = parseValue(a, spec);
            hi = parseValue(b, spec);
            if (hi < lo)
                throw new Error(`Range ${range} runs backwards`);
        }
        else {
            lo = parseValue(range, spec);
            // `5/15` means "from 5 to the end, every 15"
            hi = stepText !== undefined ? (spec.name === 'day-of-week' ? 6 : spec.max) : lo;
        }
        for (let v = lo; v <= hi; v += step)
            values.add(spec.name === 'day-of-week' && v === 7 ? 0 : v);
    }
    return { raw, values, star: raw.startsWith('*') };
}
/** Parse a cron line. Throws an Error with a readable message on bad input. */
export function parseCron(input) {
    let text = input.trim().replace(/\s+/g, ' ');
    let macro;
    if (text.startsWith('@')) {
        const key = text.split(' ')[0].toLowerCase();
        if (key === '@reboot')
            throw new Error('@reboot runs once when cron starts, so it has no schedule to show.');
        if (!MACROS[key])
            throw new Error(`Unknown macro ${key}. Try @hourly, @daily, @weekly, @monthly or @yearly.`);
        macro = key;
        text = MACROS[key];
    }
    const parts = text.split(' ');
    if (parts.length !== 5) {
        throw new Error(parts.length === 6
            ? 'That has six fields. Standard cron has five (minute hour day month weekday); drop the seconds or the command.'
            : `Expected 5 fields (minute hour day month weekday), found ${parts.length}.`);
    }
    const [minute, hour, dom, month, dow] = parts.map((p, i) => parseField(p, SPECS[i]));
    return { minute, hour, dom, month, dow, macro };
}
/** Does this cron fire at this minute? `utc` picks the clock to read. */
export function matches(c, d, utc = false) {
    const mi = utc ? d.getUTCMinutes() : d.getMinutes();
    const h = utc ? d.getUTCHours() : d.getHours();
    const dm = utc ? d.getUTCDate() : d.getDate();
    const mo = (utc ? d.getUTCMonth() : d.getMonth()) + 1;
    const wd = utc ? d.getUTCDay() : d.getDay();
    return c.minute.values.has(mi) && c.hour.values.has(h) && c.month.values.has(mo) && dayMatches(c, dm, wd);
}
/** Cron's quirk: if both day fields are restricted, either one is enough. */
function dayMatches(c, dm, wd) {
    const a = c.dom.values.has(dm);
    const b = c.dow.values.has(wd);
    return c.dom.star || c.dow.star ? a && b : a || b;
}
/**
 * The next `count` run times after `from`. Skips whole months, days and hours
 * that can't match, so even rare schedules are quick. Gives up after about
 * eight years, which only impossible dates like 30 February reach.
 */
export function nextRuns(c, from, count, utc = false) {
    const out = [];
    const d = new Date(from.getTime());
    // start at the next whole minute
    if (utc)
        d.setUTCSeconds(0, 0);
    else
        d.setSeconds(0, 0);
    d.setTime(d.getTime() + 60000);
    const limit = from.getTime() + 8 * 366 * 86400000;
    const get = (k) => d[(utc ? 'getUTC' : 'get') + k]();
    let guard = 0;
    while (out.length < count && d.getTime() < limit && guard++ < 500000) {
        if (!c.month.values.has(get('Month') + 1)) {
            if (utc)
                d.setTime(Date.UTC(get('FullYear'), get('Month') + 1, 1));
            else
                d.setTime(new Date(get('FullYear'), get('Month') + 1, 1).getTime());
            continue;
        }
        if (!dayMatches(c, get('Date'), get('Day'))) {
            if (utc)
                d.setTime(Date.UTC(get('FullYear'), get('Month'), get('Date') + 1));
            else
                d.setTime(new Date(get('FullYear'), get('Month'), get('Date') + 1).getTime());
            continue;
        }
        if (!c.hour.values.has(get('Hours'))) {
            d.setTime(d.getTime() + (60 - get('Minutes')) * 60000);
            continue;
        }
        if (!c.minute.values.has(get('Minutes'))) {
            d.setTime(d.getTime() + 60000);
            continue;
        }
        out.push(new Date(d.getTime()));
        d.setTime(d.getTime() + 60000);
    }
    return out;
}
// ---------------------------------------------------------------- describing
const pad = (n) => String(n).padStart(2, '0');
function listWords(items, joiner = 'and') {
    if (items.length <= 1)
        return items.join('');
    return `${items.slice(0, -1).join(', ')} ${joiner} ${items[items.length - 1]}`;
}
function nameOf(v, spec) {
    if (spec.name === 'month')
        return MONTH_NAMES[v - 1];
    if (spec.name === 'day-of-week')
        return DAY_NAMES[v % 7];
    return String(v);
}
/** Describe one field from its text, e.g. `1-5` → "Monday through Friday". */
function describeField(raw, spec, label = '') {
    const pieces = raw.split(',').map((part) => {
        const [range, step] = part.split('/');
        const unit = spec.name;
        const nm = (s) => nameOf(parseValue(s, spec), spec);
        if (step) {
            const every = `every ${Number(step) === 1 ? '' : ordinal(Number(step)) + ' '}${unit}`;
            if (range === '*')
                return every;
            if (range.includes('-')) {
                const [a, b] = range.split('-');
                return `${every} from ${nm(a)} through ${nm(b)}`;
            }
            return `${every} from ${nm(range)}`;
        }
        if (range === '*')
            return `every ${unit}`;
        if (range.includes('-')) {
            const [a, b] = range.split('-');
            return `${nm(a)} through ${nm(b)}`;
        }
        return nm(range);
    });
    const text = listWords(pieces);
    return label && !text.startsWith('every') ? `${label} ${text}` : text;
}
function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
const isPlain = (f) => /^\d+(,\d+)*$/.test(f.raw);
/** A sentence in the style of crontab.guru: "At 04:05 on Monday." */
export function describe(c) {
    const [sMin, sHour, sDom, sMonth, sDow] = SPECS;
    let time;
    const mins = [...c.minute.values].sort((a, b) => a - b);
    const hours = [...c.hour.values].sort((a, b) => a - b);
    if (isPlain(c.minute) && isPlain(c.hour) && mins.length * hours.length <= 6) {
        const times = [];
        for (const h of hours)
            for (const m of mins)
                times.push(`${pad(h)}:${pad(m)}`);
        time = `At ${listWords(times)}`;
    }
    else if (c.minute.raw === '*' && c.hour.raw === '*') {
        time = 'At every minute';
    }
    else {
        let minPart;
        if (c.minute.raw === '*')
            minPart = 'every minute';
        else if (isPlain(c.minute))
            minPart = `minute ${listWords(mins.map(String))}`;
        else
            minPart = describeField(c.minute.raw, sMin, 'minute');
        let hourPart = '';
        if (c.hour.raw !== '*') {
            hourPart = isPlain(c.hour) ? ` past hour ${listWords(hours.map(String))}` : ` past ${describeField(c.hour.raw, sHour, 'hour')}`;
        }
        time = `At ${minPart}${hourPart}`;
    }
    const days = [];
    const domText = c.dom.raw === '*' ? '' : `on ${describeField(c.dom.raw, sDom, 'day-of-month')}`;
    const dowText = c.dow.raw === '*' ? '' : `on ${describeField(c.dow.raw, sDow)}`;
    if (domText && dowText)
        days.push(c.dom.star || c.dow.star ? `${domText} and ${dowText}` : `${domText} or ${dowText}`);
    else if (domText || dowText)
        days.push(domText || dowText);
    const month = c.month.raw === '*' ? '' : `in ${describeField(c.month.raw, sMonth)}`;
    return [time, ...days, month].filter(Boolean).join(' ') + '.';
}
