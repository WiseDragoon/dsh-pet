/**
 * 插件主动展示给用户的文案的英文版；键集必须与 notice-zh 完全一致。
 */
import type { Key } from './notice-zh.ts';

export const en: Record<Key, string> = {
  'pet.description': 'Choose the pet (the target of /chat; use the picker or type an id/name)',
  'pet.hint': '[pet id or name] (empty = show the current one)',
  'pet.current': 'Current pet: {name}',
  'pet.none': '(no pet to interact with)',
  'pet.selected': 'Selected pet: {name}',
  'pet.ambiguous': '"{arg}" matches {count} pets (ids: {ids}); pick one by id',
  'pet.idSeparator': ', ',
  'pet.notFound': 'No pet "{arg}" (an id or a name works; press Enter on /pet to open the picker)',
  'chat.description': 'Chat with the pet: empty = one whisper; a message = normal chat',
  'chat.hint': '[message] (empty = whisper)',
  'chat.noPet': 'No pet to interact with',
  'chat.whispered': 'The pet is whispering a line',
  'chat.sent': 'Sent — the pet will reply shortly',
  'balance.description': 'Show the pet balance now (pops up the balance bubble)',
  'balance.triggered': 'Balance display triggered',
  'todo.dueNow': 'Master, "{label}" is due now — don’t forget!',
  'todo.overdue': 'Master, "{label}" is {span} overdue — don’t forget!',
  'todo.upcoming': 'Master, "{label}" is due in {span}!',
  'todo.minute': '{n} minute',
  'todo.minutes': '{n} minutes',
  'todo.hour': '{n} hour',
  'todo.hours': '{n} hours',
  'todo.day': '{n} day',
  'todo.days': '{n} days',
  'electron.cacheInvalid': 'Electron cache is invalid — downloading it again',
  'electron.downloading': 'Downloading Electron {version}',
  'electron.progress': 'Electron download {percent}% · {done}/{total}MB',
  'electron.extracting': 'Downloaded ({seconds}s), extracting',
  'electron.ready': 'Electron ready ({seconds}s), starting the desktop pet',
  'electron.failed': 'Electron download failed: {reason}',
};
