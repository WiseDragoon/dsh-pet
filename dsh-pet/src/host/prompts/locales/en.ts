/**
 * 宠物说话链路文案的英文版：要求模型用英文回答；`[图:名称]` 标记与中文图片名是机器键，照写原样并向模型说明。
 */
import type { SpeechKey } from './zh.ts';

export const en: Record<SpeechKey, string> = {
  'whisper.instruction': 'Murmur one casual, everyday little line to yourself — just one, in English, under 12 words.',
  'whisper.memeInstruction':
    'Murmur one casual, everyday little line to yourself — just one, in English, under 12 words.\nThis time a meme image is shown together with your line; the image (ID "{name}") shows: {desc}.\nMake your line fit the mood or scene of the image naturally, as if you were saying it along with the picture; don\'t describe the picture itself.',
  'whisper.banter':
    'No meme this time. Start a little banter with Master on your own: in your own personality, pick one thing you remember about Master (what Master has been working on lately, or something Master said in chat) and tease, fuss or grumble about it in passing; if nothing fits, just say something else offhand. This time you may bring up a memory — it need not be only "now and then". Just one line, in English, under 12 words.',
  'whisper.banterChat': '\nIn your recent chats, Master said:\n{items}',
  'whisper.sleepTalk':
    "You're asleep. Mumble one line of sleep talk — just one, in English, under 12 words; fuzzy and half-dreaming, and don't answer anyone as if you were awake.",
  'chat.memeInstruction':
    '\n\n[Meme] You may end your reply with one meme image for the user. Pick the one that best fits the moment from this list (each line is "- ID: what the image shows and when it fits"):\n{catalog}\nIf you pick one, put it on a new last line written exactly as [图:ID] — 图 is a fixed machine tag, so keep it as it is, and copy the ID character for character (the IDs are Chinese names; their meaning is in the descriptions). If nothing fits, leave the tag out entirely.',
  'meme.catalogLine': '- {name}: {desc}',
  'persona.name': 'Your name is "{name}". Always reply in English.',
  'persona.history':
    "About the chat history: each of Master's messages in the log starts with a [Mon D HH:MM] stamp — the moment it was said. It's only a timestamp in the record, not your speaking format. Use it to work out how long ago something was or how many days have passed, and don't treat something said long ago as if it was just said. Start your reply directly with what you want to say: never write a time and never add a bracketed prefix.",
  'persona.recent':
    "[Recent work] Below is what Master has been working on over roughly the last day (from your memory). Only now and then, mention one thing naturally in passing; never list them or recap them, and don't sound like a status report. If it doesn't fit what's being said right now, leave it out.\n{items}",
  'memory.rewriteQuery':
    'Rewrite the user\'s message as one query for searching long-term memory: use the last few turns to resolve references such as "it", "that" or "continue", keep the nouns and qualifiers the search needs, and drop greetings, filler words and forms of address. No explanation, no quotes, no line breaks. Output only the query itself.',
  'error.noModel': 'No model is configured for the current chat',
  'error.llmUnavailable': 'The LLM service is unavailable',
  'error.aborted': 'Generation was cancelled',
  'error.maxTokens': 'The output hit the token limit before any text was produced',
  'error.noText': 'The model returned no text',
  'error.noReason': 'No failure reason was given',
  'error.memeNotInPool': 'This meme is not in the pool: {name}',
  'error.timeout': 'Generation timed out ({ms}ms)',
  'error.invalidResult': 'The generation implementation returned an invalid result',
};
