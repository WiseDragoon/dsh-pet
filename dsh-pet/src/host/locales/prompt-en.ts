/**
 * 注入模型或写进记忆服务的文本片段的英文版；键集必须与 prompt-zh 完全一致。
 */
import type { Key } from './prompt-zh.ts';

export const en: Record<Key, string> = {
  'action.intro':
    '\n\n[Action] You may do one action for Master at the end of your reply. Pick the one that best fits the moment from this list:\n',
  'action.outro':
    '\nIf you pick one, put it on its own last line as [动作:NAME] — 动作 is a fixed machine tag, write it exactly like that, and copy NAME character for character (names are Chinese animation IDs; read them for meaning, never translate them). If nothing fits, leave the tag out entirely.',
  'memory.evidenceHeader':
    'Relevant information retrieved from long-term memory, for your reference; if it conflicts with what the user says this time, trust the user:',
  'memory.topicSection': '[Topic memory]',
  'memory.atomSection': '[Atomic memory]',
  'memory.titleSeparator': ': ',
  'memory.turn': 'User: {user}\nPet: {reply}',
};
