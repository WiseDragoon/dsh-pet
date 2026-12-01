/**
 * 时间背景的中文原文：时段、工作日 / 周末、星期、月份、节日名与各句式模板；形状是本字典的真源。
 * 模板占位符用 `{name}` 写法，由 formatText 填值。
 */
export const zh = {
  /** 时段：一天分 9 档（划分见 ../constants 的 SLOTS）。 */
  slots: {
    smallHours: '凌晨',
    dawn: '清晨',
    earlyMorning: '早上',
    morning: '上午',
    noon: '中午',
    afternoon: '下午',
    dusk: '傍晚',
    evening: '晚上',
    lateNight: '深夜',
  },
  dayKinds: { weekday: '工作日', weekend: '周末' },
  /** 索引 = Date.getDay()（0 = 周日）。 */
  weekdays: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
  /** 索引 = Date.getMonth()；月份刻意不补零——中文写「2月17日」比「02月17日」自然。 */
  months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  /** 历史前缀用的月份；中文与 months 相同。 */
  monthsShort: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  /** 节日 / 假期名：name 用于节前 / 节中 / 节后措辞，spoken 是当天「今天是…」的口语名（缺省用 name）。 */
  festivals: {
    valentines: { name: '情人节' },
    newYearsEve: { name: '跨年夜' },
    aprilFools: { name: '愚人节' },
    youthDay: { name: '青年节' },
    lunarNewYearsEve: { name: '除夕' },
    lanternFestival: { name: '元宵节' },
    springFestival: { name: '春节', spoken: '大年初一' },
    midAutumn: { name: '中秋节' },
    nationalDay: { name: '国庆节' },
    newYear: { name: '元旦', spoken: '新年第一天' },
    dragonBoat: { name: '端午节' },
    qingming: { name: '清明节' },
    laborDay: { name: '劳动节' },
    childrensDay: { name: '儿童节' },
    qixi: { name: '七夕' },
    ghostFestival: { name: '中元节' },
    longtaitou: { name: '龙抬头' },
    doubleNinth: { name: '重阳节' },
    laba: { name: '腊八节' },
    littleNewYear: { name: '小年' },
    winterBreak: { name: '寒假' },
    summerBreak: { name: '暑假' },
    womensDay: { name: '妇女节' },
    teachersDay: { name: '教师节' },
    partyFounding: { name: '建党节' },
    armyDay: { name: '建军节' },
    halloween: { name: '万圣夜' },
    christmasEve: { name: '平安夜' },
    christmas: { name: '圣诞节' },
  },
  phrases: {
    line: '【当下】{place}现在是{date}{weekday} {time}，{slot}，{dayKind}{holiday}{weather}。这只是背景，不必刻意报时，也别句句都提节日{orWeather}——多数时候正常说话就好，真贴切时才顺口带一句。',
    place: '你在{place}（按网络粗估，不一定准），',
    placeCjk: '{region}{city}',
    placeLatin: '{region} {city}',
    date: '{year}年{month}{day}日',
    clause: '，{clause}',
    orWeather: '或天气',
    weather: '外面{summary}，气温 {temp}°C，体感 {feels}°C，湿度 {humidity}%，风速 {wind} km/h',
    weatherUnknown: '外面的天气这次没查到，主人问起就说不知道、别编',
    stamp: '{month}{day}日 {time}',
    stampWithYear: '{year}年{month}{day}日 {time}',
    festivalTomorrow: '明天就是{name}',
    festivalSoon: '快要过{name}了',
    festivalToday: '今天是{name}',
    festivalLastDay: '{name}假期最后一天了',
    festivalOngoing: '还在{name}假期里',
    festivalJustOver: '{name}刚过完',
    festivalOverSoFast: '{name}这么快就过完了',
    seasonTomorrow: '明天就放{name}了',
    seasonSoon: '快要放{name}了',
    seasonStart: '{name}开始了',
    seasonEnding: '{name}快结束了',
    seasonOngoing: '正在放{name}',
    seasonJustOver: '{name}刚结束',
    seasonOverSoFast: '{name}这么快就过完了',
  },
};

/** 时间背景文案的形状：en 必须逐键对齐。 */
export type TimeText = typeof zh;
