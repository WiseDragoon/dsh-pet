/**
 * 文案组装：把命中的节日、节气与时段拼成一句话，另提供历史消息用的时间前缀。
 *
 * 不读时钟、不碰 IO；候选由 ./lunar 提供，城市与天气由调用方查好后经 env 传入，措辞按当前语言取自 ./locales。
 * 必须始终成立：同一日期、同一语言多次调用结果一致，不依赖调用顺序；不传 env 时输出与加入环境前逐字相同。
 * @module dsh-pet/src/host/time-context/context
 */
import { formatText } from '../../shared/lang.ts';
import { MAX_AHEAD, MAX_LOOKBACK, SEASON_ENTRIES } from './entries.ts';
import type { Candidate, Entry, RankedEntry } from './entries.ts';
import {
  DEFAULT_AFTER,
  DEFAULT_AHEAD,
  DEFAULT_SPAN,
  SEASON_AFTER,
  SEASON_AHEAD,
  SEASON_ENDING_AHEAD,
  isWeekend,
  pad2,
  slotIdOf,
} from './constants.ts';
import { timeText, type TimeText } from './locales/index.ts';
import { dayOfYear, dayOfYearOf, entriesAt } from './lunar.ts';

/** 时间行里附带的环境事实（城市与天气）。 */
export interface TimeContextEnv {
  /** 省 / 州（如“江西省”）；缺省 = 不知道省份，地点只写城市。 */
  readonly region?: string;
  /** 市（如“南昌市”）；缺省 = 不知道在哪，连“你在……”一起省掉。 */
  readonly city?: string;
  /** 此刻天气；缺省 = 没有可用天气，只写一句“这次没查到”的交代，防止模型自己编。 */
  readonly weather?: WeatherFacts;
}

/** 天气事实：只用于拼一句口语，不承诺展示格式。 */
export interface WeatherFacts {
  /** 天气短语（如“阴”）。 */
  readonly summary: string;
  /** 气温（°C）。 */
  readonly temperatureC: number;
  /** 体感温度（°C）。 */
  readonly apparentC: number;
  /** 相对湿度（%）。 */
  readonly humidityPercent: number;
  /** 风速（km/h）。 */
  readonly windKph: number;
}

/** 句式模板的键。 */
type PhraseKey = keyof TimeText['phrases'];

/**
 * 相位 → 从句措辞。
 * @param entry - 节日条目；`id` 决定名字，`span` 决定默认窗口。
 * @param delta - 相对节日起始日的天数：> 0 = 还有这么多天；0 = 起始当天；< 0 = 已在节期内或过后。
 * @param text - 当前语言的文案。
 */
function phraseOf(entry: Entry, delta: number, text: TimeText): string {
  const span = entry.span ?? DEFAULT_SPAN;
  const names = text.festivals[entry.id];
  const say = (key: PhraseKey, name: string = names.name): string => formatText(text.phrases[key], { name });
  if (delta > 0) return say(delta === 1 ? 'festivalTomorrow' : 'festivalSoon');
  if (delta === 0) return say('festivalToday', 'spoken' in names ? names.spoken : names.name);
  // 节期内（长假分段说，避免十几天重复同一句）：进入节日体的第 daysIn + 1 天
  const daysIn = -delta;
  if (daysIn < span) return say(span - daysIn === 1 ? 'festivalLastDay' : 'festivalOngoing');
  // 节后：rest 是「结束后第几天」（0 起）
  const rest = daysIn - span;
  return say(rest <= 1 ? 'festivalJustOver' : 'festivalOverSoFast');
}

/**
 * 条目 → 候选从句（不在自身窗口内则返回 undefined）。
 * @param ranked - 已排序条目；`priority` 高者先出候选。
 * @param delta - 相对节日起始日的天数。
 * @param text - 当前语言的文案。
 */
function candidateOf(ranked: RankedEntry, delta: number, text: TimeText): Candidate | undefined {
  const { entry, priority } = ranked;
  const ahead = entry.ahead ?? DEFAULT_AHEAD;
  const span = entry.span ?? DEFAULT_SPAN;
  const after = entry.after ?? DEFAULT_AFTER;
  const daysIn = -delta;
  if (delta > 0) {
    if (delta > ahead) return undefined;
  } else if (delta < 0) {
    if (daysIn >= span + after) return undefined;
  }
  return { clause: phraseOf(entry, delta, text), priority };
}

/** 假期区间 → 候选从句（不在窗口内返回 undefined）。 */
function seasonCandidateOf(date: Date, text: TimeText): Candidate | undefined {
  const year = date.getFullYear();
  const today = dayOfYear(date);
  for (const ranked of SEASON_ENTRIES) {
    const { entry, priority, from: fromMd, to: toMd } = ranked;
    const say = (key: PhraseKey): Candidate => ({
      clause: formatText(text.phrases[key], { name: text.festivals[entry.id].name }),
      priority,
    });
    const from = dayOfYearOf(year, fromMd);
    const to = dayOfYearOf(year, toMd);
    if (today < from) {
      const ahead = from - today;
      if (ahead > SEASON_AHEAD) continue;
      return say(ahead === 1 ? 'seasonTomorrow' : 'seasonSoon');
    }
    if (today <= to) {
      if (today === from) return say('seasonStart');
      if (to - today < SEASON_ENDING_AHEAD) return say('seasonEnding');
      return say('seasonOngoing');
    }
    const rest = today - to - 1;
    if (rest >= SEASON_AFTER) continue;
    return say(rest <= 1 ? 'seasonJustOver' : 'seasonOverSoFast');
  }
  return undefined;
}

/**
 * 节日从句：扫描窗口内枚举每一天命中的条目、算出各自相位与措辞，取优先级最小（数组里最靠前）的那个。
 * @returns 如「今天是大年初一」「快要过国庆节了」「还在春节假期里」「正在放暑假」；无节日时 ''。
 */
function holidayClauseOf(date: Date, text: TimeText): string {
  let best: Candidate | undefined;
  const keep = (candidate: Candidate | undefined): void => {
    if (candidate && (!best || candidate.priority < best.priority)) best = candidate;
  };
  for (let delta = -MAX_LOOKBACK; delta <= MAX_AHEAD; delta++) {
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
    for (const ranked of entriesAt(day)) keep(candidateOf(ranked, delta, text));
  }
  keep(seasonCandidateOf(date, text));
  return best ? best.clause : '';
}

/**
 * 节日从句（当前语言）。
 *
 * @param date - 当前时刻。
 * @returns 如「今天是大年初一」/ "today is the first day of Chinese New Year"；无节日或 `date` 非法时返回空串。
 */
export function festivalOf(date: Date): string {
  return Number.isNaN(date.getTime()) ? '' : holidayClauseOf(date, timeText());
}

/** 数值转口语：整数不带小数点，非整数留一位。 */
function numText(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * 地点短语：省 + 市。
 *
 * 省市互相包含时只留一个（“北京市 / 北京”不该写成“北京市北京”）；汉字地名直接连写，
 * 拉丁文地名按语言排（中文「省 市」、英文 "City, Region"）。
 * 拼装留给提示词这一层：宿主的 /environment 只给两段原始数据。
 *
 * @param region - 省 / 州；空串或缺省表示没有这一段。
 * @param city - 市；空串或缺省表示不知道在哪。
 * @param text - 当前语言的文案。
 * @returns 展示用地点；城市未知时 undefined。
 */
function placeTextOf(region: string | undefined, city: string | undefined, text: TimeText): string | undefined {
  if (city === undefined || city === '') return undefined;
  if (region === undefined || region === '' || region === city) return city;
  if (region.includes(city)) return region;
  if (city.includes(region)) return city;
  const pattern = /[\u4e00-\u9fa5]$/u.test(region) ? text.phrases.placeCjk : text.phrases.placeLatin;
  return formatText(pattern, { region, city });
}

/** 天气从句：有数据时拼一句口语，没有时给出“别编”的交代。 */
function weatherClauseOf(weather: WeatherFacts | undefined, text: TimeText): string {
  if (weather === undefined) return text.phrases.weatherUnknown;
  return formatText(text.phrases.weather, {
    summary: weather.summary,
    temp: numText(weather.temperatureC),
    feels: numText(weather.apparentC),
    humidity: numText(weather.humidityPercent),
    wind: numText(weather.windKph),
  });
}

/**
 * 生成注入 system 末尾的时间背景（一行，当前语言）。
 * @param date - 当前时刻（生产调用方传 new Date()；测试传固定日期）。
 * @param env - 可选的环境事实：传了就多写地点与天气，不传则与加入环境前逐字一致。
 * @returns 形如
 *   `【当下】你在江西省南昌市（按网络粗估，不一定准），现在是2026年10月8日星期四 21:32，晚上，工作日，外面阴，气温 13.1°C，体感 12.9°C，湿度 84%，风速 2 km/h。这只是背景，……`
 *   无节日时中间那一段省略；非法 Date → 空串（调用方据此不加这一行）。
 */
export function timeContextOf(date: Date, env?: TimeContextEnv): string {
  // 非法 Date 的 getFullYear()/getDay() 都返回 NaN，直接拼会产出「NaN年NaN月」——显式挡掉
  if (Number.isNaN(date.getTime())) return '';
  const text = timeText();
  const day = date.getDay();
  const hour = date.getHours();
  const holiday = holidayClauseOf(date, text);
  // 地点带“粗估”括号：城市来自 IP 而不是主人亲口说的，不说明的话模型会当成事实报出来
  const placeName = placeTextOf(env?.region, env?.city, text);
  const clause = (value: string): string => formatText(text.phrases.clause, { clause: value });
  return formatText(text.phrases.line, {
    place: placeName === undefined ? '' : formatText(text.phrases.place, { place: placeName }),
    date: formatText(text.phrases.date, {
      year: date.getFullYear(),
      month: text.months[date.getMonth()],
      day: date.getDate(),
    }),
    weekday: text.weekdays[day],
    time: pad2(hour) + ':' + pad2(date.getMinutes()),
    slot: text.slots[slotIdOf(hour)],
    dayKind: text.dayKinds[isWeekend(day) ? 'weekend' : 'weekday'],
    holiday: holiday ? clause(holiday) : '',
    weather: env === undefined ? '' : clause(weatherClauseOf(env.weather, text)),
    orWeather: env === undefined ? '' : text.phrases.orWeather,
  });
}

/**
 * 历史消息的时间前缀（对话历史专用）：`10月31日 22:53` / `Oct 31 22:53`，跨年时带年份。
 *
 * 不带方括号，由调用方决定怎么包；是否加前缀（阈值）也归调用方判断。
 *
 * @param ts - 那条消息的发送时刻（毫秒时间戳，`memory.json` 里每条都带）。
 * @param now - 当前时刻；与发送时刻不同年时前缀带年份，消掉“哪一年”的歧义。
 * @returns `ts` 或 `now` 非法时返回空串（调用方据此不加前缀，原样发送）。
 */
export function historyStampOf(ts: number, now: Date): string {
  const at = new Date(ts);
  if (Number.isNaN(at.getTime()) || Number.isNaN(now.getTime())) return '';
  const text = timeText();
  const sameYear = at.getFullYear() === now.getFullYear();
  return formatText(sameYear ? text.phrases.stamp : text.phrases.stampWithYear, {
    year: at.getFullYear(),
    month: text.monthsShort[at.getMonth()],
    day: at.getDate(),
    time: pad2(at.getHours()) + ':' + pad2(at.getMinutes()),
  });
}
