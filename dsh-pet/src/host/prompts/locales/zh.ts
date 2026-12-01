/**
 * 宠物说话链路文案的中文原文（碎碎念、梦话、对话的提示词片段，人设附加段，生成失败说明）；键集是本字典的真源。
 * `[图:名称]` 是固定的机器标记，解析侧只认这个写法，英文版也照写。
 */
export const zh = {
  'whisper.instruction': '随便说一句日常碎碎念，一句就好，20 字以内。',
  'whisper.memeInstruction':
    '随便说一句日常碎碎念，一句就好，20 字以内。\n这次会配一张表情包一起显示，图的内容是：{name}（{desc}）。\n请让这句话和这张图的情绪/场景自然契合，像是配合画面说出来的；不要描述画面本身。',
  'whisper.sleepTalk': '你正在睡觉，随便嘟囔一句梦话，一句就好，20 字以内；含糊、半梦半醒，不要清醒地回应任何人。',
  'chat.memeInstruction':
    '\n\n[配图] 回复结尾可选附一张表情包给用户看，从下列清单里挑最贴合当前语境的：\n{catalog}\n挑中就在回复最后另起一行写 [图:名称]（名称原样照抄）；没有合适的就完全不要写这个标记。',
  'meme.catalogLine': '- {name}：{desc}',
  'persona.name': '你的名字是“{name}”。',
  'persona.history':
    '【历史】对话记录里，主人的话前面标着 [月日 时:分]，那是那句话发生的时刻；它只是记录里的时间标注，不是你的说话格式。判断“多久以前”“隔了几天”时按它换算，别把隔了很久的话当成刚说过的。你的回复直接从正文开始，不要写时间、不要加方括号前缀。',
  'memory.rewriteQuery':
    '把用户这句话改写成一条用于检索长期记忆的查询：结合最近几轮对话还原「它」「那个」「继续」这类指代，保留检索需要的名词与限定词，去掉寒暄、语气词与称呼，不要解释、不要引号、不要换行。只输出这条查询本身。',
  'error.noModel': '当前对话未配置模型',
  'error.llmUnavailable': 'LLM 服务不可用',
  'error.aborted': '生成已取消',
  'error.maxTokens': '输出达到上限，未产出正文',
  'error.noText': '模型未返回文本',
  'error.noReason': '未提供失败原因',
  'error.memeNotInPool': '表情包不在池内：{name}',
  'error.timeout': '生成超时（{ms}ms）',
  'error.invalidResult': '生成实现返回了非法结果',
};

/** 说话链路文案的键。 */
export type SpeechKey = keyof typeof zh;
