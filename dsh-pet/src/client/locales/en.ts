/**
 * 宠物自有网页界面的英文文案；键集必须与 zh 一致。
 */
import type { Key, LineKey } from './zh.ts';

export const en: Record<Key, string> = {
  'baifan.menu': 'Free rice',
  'baifan.toast.start': 'Free rice — mealtime!',
  'baifan.toast.restart': 'Starting over',
  'baifan.toast.lockLost': 'Lost the lock — show over',
  'baifan.toast.takenOver': 'You took over — show over',
  'baifan.toast.waitLock': 'The last show is still wrapping up, waiting for it to expire…',
  'baifan.error.notDisplayed': 'This pet isn’t shown on the web page (display={display})',
  'baifan.error.lockFailed': 'Couldn’t get the lock: {reason}',
  'baifan.error.lockBusy': 'Someone else is using this pet, try again later',
  'baifan.error.playFailed': 'Couldn’t play the animation: {reason}',
  'baifan.error.petMissing': 'Can’t find this pet on this page',
  'chat.captureFailed': 'Screenshot failed: {reason}',
  'notify.permissionNotGranted': 'Permission not granted ({state})',
};

/** 吃白饭的台词池（英文）。 */
export const enLines: Record<LineKey, readonly string[]> = {
  'baifan.start': ['Mealtime—!', 'Rice time!', 'Hungry, hungry, hungry!'],
  'baifan.down': ['Wait for me, coming down…', 'I smell rice down there', 'Excuse me, coming through!'],
  'baifan.expect': ['Rice? Where’s my rice?', 'Hurry, hurry!', '…Isn’t it ready yet?'],
  'baifan.drop': ['Here it comes!', 'Catch it!', 'Coming, coming!'],
  'baifan.bowl': ['A whole bowl, the best!', 'This bowl is mine', 'One more bowl, please'],
  'baifan.ball': ['Rice ball, rice ball!', 'One bite each', 'Shaped just right'],
  'baifan.full': ['*Burp*—I can still eat!', 'That’s barely a snack', 'Ten more, Master!'],
};
