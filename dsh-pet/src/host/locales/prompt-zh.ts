/**
 * 注入模型或写进记忆服务的文本片段的中文原文；键集是 prompt 字典的真源。
 * `[动作:名称]` 是固定的机器标记，两种语言都照写，解析侧只认这个写法（另收 `action` 别名兜底）。
 */
export const zh = {
  'action.intro': '\n\n[动作] 回复结尾可选做一个动作给用户看，从下列清单里挑最贴合当前语境的：\n',
  'action.outro': '\n挑中就在回复最后另起一行写 [动作:名称]（名称原样照抄）；没有合适的就完全不要写这个标记。',
  'memory.evidenceHeader': '以下是从长期记忆里检索到的相关信息，供你参考；与用户这次说的话冲突时，以用户为准：',
  'memory.topicSection': '[主题记忆]',
  'memory.atomSection': '[原子记忆]',
  'memory.titleSeparator': '：',
  'memory.turn': '用户：{user}\n宠物：{reply}',
};

export type Key = keyof typeof zh;
