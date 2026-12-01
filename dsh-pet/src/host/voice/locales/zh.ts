/** 内置 edge 音色的中文展示名与标签（键 = 音色 id）；形状是本字典的真源，键的顺序不代表展示顺序。 */
export const zh = {
  'zh-CN-XiaoxiaoNeural': { name: '晓晓', tag: '女 · 通用' },
  'zh-CN-XiaoyiNeural': { name: '晓伊', tag: '女 · 活泼' },
  'zh-CN-YunxiNeural': { name: '云希', tag: '男 · 年轻' },
  'zh-CN-YunjianNeural': { name: '云健', tag: '男 · 沉稳' },
  'en-US-JennyNeural': { name: 'Jenny', tag: '女 · 英语 · 通用' },
  'en-US-AnaNeural': { name: 'Ana', tag: '女 · 英语 · 可爱' },
  'en-US-GuyNeural': { name: 'Guy', tag: '男 · 英语 · 年轻' },
  'en-US-ChristopherNeural': { name: 'Christopher', tag: '男 · 英语 · 沉稳' },
};

/** 音色展示文案的形状：en 必须逐个音色对齐。 */
export type VoiceLabels = typeof zh;

/** 有展示文案的音色 id。 */
export type VoiceId = keyof VoiceLabels;
