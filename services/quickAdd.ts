import dayjs from 'dayjs';

export type QuickParse = {
  title: string;
  day?: dayjs.Dayjs;
  time?: { hour: number; minute: number };
  durationMin?: number;
  tagName?: string;
  /** The parts that were understood, for the hint under the name field. */
  found: string[];
};

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const take = (text: string, re: RegExp): [RegExpMatchArray | null, string] => {
  const m = text.match(re);
  if (!m || m.index === undefined) return [null, text];
  return [m, (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ')];
};

/**
 * Reads a day, a start time, a length and a #tag out of a typed task name.
 * "Gym tomorrow 6pm 1h #health" → title "Gym", tomorrow, 18:00, 60 min, tag "health".
 */
export function parseQuickAdd(input: string, now = dayjs()): QuickParse {
  let text = ` ${input} `;
  const out: QuickParse = { title: input.trim(), found: [] };

  // #tag
  let m: RegExpMatchArray | null;
  [m, text] = take(text, /\s#([\p{L}\d_-]+)/u);
  if (m) out.tagName = m[1];

  // Length: "for 1h 30m", "1h30", "90 min", "2 hours", "45m"
  [m, text] = take(text, /\s(?:for\s+)?(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hour|hours)\b(?:\s*(\d+)\s*(?:m|min|mins|minutes)?\b)?/i);
  if (m) {
    out.durationMin = Math.round(parseFloat(m[1].replace(',', '.')) * 60) + (m[3] ? Number(m[3]) : 0);
  } else {
    [m, text] = take(text, /\s(?:for\s+)?(\d+)\s*(m|min|mins|minute|minutes)\b/i);
    if (m) out.durationMin = Number(m[1]);
  }

  // Day
  [m, text] = take(text, /\s(today|tonight|tomorrow|tmrw|tmr)\b/i);
  if (m) {
    const word = m[1].toLowerCase();
    out.day = word.startsWith('to') && word !== 'tomorrow' ? now : now.add(1, 'day');
    if (word === 'tonight' && !out.time) out.time = { hour: 20, minute: 0 };
  } else {
    [m, text] = take(text, /\s(?:on\s+|next\s+)?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|sday|nesday|rsday|urday)?\b/i);
    if (m) {
      const idx = WEEKDAYS.findIndex((d) => d.startsWith(m![1].toLowerCase().slice(0, 3)));
      let diff = (idx - now.day() + 7) % 7;
      if (diff === 0) diff = 7;
      out.day = now.add(diff, 'day');
    } else {
      [m, text] = take(text, /\sin\s+(\d+)\s+days?\b/i);
      if (m) out.day = now.add(Number(m[1]), 'day');
    }
  }

  // Time: "6pm", "6:30 pm", "18:00", "at 7", "noon"
  [m, text] = take(text, /\s(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i);
  if (m) {
    let hour = Number(m[1]) % 12;
    if (m[3].toLowerCase() === 'pm') hour += 12;
    out.time = { hour, minute: m[2] ? Number(m[2]) : 0 };
  } else {
    [m, text] = take(text, /\s(?:at\s+)?([01]?\d|2[0-3])[:.](\d{2})\b/);
    if (m) {
      out.time = { hour: Number(m[1]), minute: Number(m[2]) };
    } else {
      [m, text] = take(text, /\sat\s+(\d{1,2})\b/i);
      if (m) {
        const h = Number(m[1]);
        // "at 6" without am/pm: assume the afternoon for 1 to 7.
        out.time = { hour: h >= 1 && h <= 7 ? h + 12 : h % 24, minute: 0 };
      } else {
        [m, text] = take(text, /\s(?:at\s+)?(noon|midday)\b/i);
        if (m) out.time = { hour: 12, minute: 0 };
      }
    }
  }

  const title = text.replace(/\s+/g, ' ').trim();
  out.title = title || input.trim();

  if (out.day) out.found.push(out.day.isSame(now, 'day') ? 'Today' : out.day.isSame(now.add(1, 'day'), 'day') ? 'Tomorrow' : out.day.format('ddd D MMM'));
  if (out.time) out.found.push(dayjs().hour(out.time.hour).minute(out.time.minute).format('h:mm A'));
  if (out.durationMin) out.found.push(out.durationMin >= 60 ? `${+(out.durationMin / 60).toFixed(2)} h` : `${out.durationMin} min`);
  if (out.tagName) out.found.push(`#${out.tagName}`);
  return out;
}
