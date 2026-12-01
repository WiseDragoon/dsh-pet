/**
 * 气泡与弹窗的零散英文文案；键集必须与 zh 完全一致。
 */
import type { BubbleKey } from './bubble-zh.ts';

export const bubbleEn: Record<BubbleKey, string> = {
  'env.title': 'Weather',
  'env.place': '{city}, {region}',
  'env.empty': "Can't get the weather right now",
  'env.apparent': 'Feels like',
  'env.humidity': 'Humidity',
  'env.wind': 'Wind',
  'env.observed': 'Observed {time}',
  'whisper.noProvider': 'No model is set for this conversation, so Whisper is unavailable',
  'whisper.failed': "Couldn't come up with a whisper",
  'whisper.failedWith': "Couldn't come up with a whisper: {message}",
  'score.detail': 'Speed {speed} · Size {size}',
};
