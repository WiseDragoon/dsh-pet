/**
 * 气泡与弹窗的零散中文文案（环境气泡、碎碎念失败说明、点击积分明细）；键集是 en 的真源。
 */
export const bubbleZh = {
  'env.title': '天气',
  'env.place': '{region}{city}',
  'env.empty': '暂时查不到天气',
  'env.apparent': '体感',
  'env.humidity': '湿度',
  'env.wind': '风速',
  'env.observed': '观测 {time}',
  'whisper.noProvider': '当前对话未配置模型，碎碎念不可用',
  'whisper.failed': '碎碎念生成失败',
  'whisper.failedWith': '碎碎念生成失败：{message}',
  'score.detail': '速度 {speed} · 大小 {size}',
};

/** 气泡零散文案的键。 */
export type BubbleKey = keyof typeof bubbleZh;
