/**
 * 「桌宠配置」面板的全局部分：语言、开关、语音、外观、物理、移动端、对话模型与落盘位置。
 *
 * 全部读写 state.globals（main 条目的全局字段），由 ./pets 的保存一并提交。
 * 卡片按 builder 数组返回，渲染时机由 ./pets 决定——这里不自己找容器。
 * @module dsh-pet/src/standalone/settings-page/script/globals
 */
import { LANGUAGE_SETTINGS, type LanguageSetting } from '../../../shared/lang.ts';
import { jsText, t } from '../translate.ts';

/** 语言下拉框的选项：取值域来自 shared/lang，显示名按当前语言；auto 在独立模式跟随系统语言。 */
function languageOptions(): string {
  const labels: Record<LanguageSetting, string> = {
    auto: t('globals.languageAuto'),
    zh: t('language.zh'),
    en: t('language.en'),
  };
  return JSON.stringify(LANGUAGE_SETTINGS.map((value) => ({ value, label: labels[value] })));
}

/** 生成全局卡片片段。 */
export function globalsScript(): string {
  return `
const LANGUAGE_OPTIONS = ${languageOptions()};

function globalCards() {
  return [languageCard, globalFlagsCard, voiceCard, fontCard, physicsCard, motionCard, modelCard, memoryCard, environmentCard, advancedCard];
}

function setGlobal(key, value) {
  state.globals[key] = value;
}

function languageCard() {
  const g = state.globals;
  return card(${jsText('languageTitle')}, ${jsText('globals.languageHint')}, [
    selectField('g-language', ${jsText('languageLabel')}, g.language, LANGUAGE_OPTIONS, (value) => setGlobal('language', value)),
  ]);
}

function globalFlagsCard() {
  const g = state.globals;
  return card(${jsText('globalTitle')}, ${jsText('globals.flagsHint')}, [
    toggleRow('g-notify', ${jsText('notifyToggle')}, ${jsText('globals.notifyHint')}, g.notificationsEnabled, (value) => setGlobal('notificationsEnabled', value)),
    toggleRow('g-notify-focused', ${jsText('notifyWhenFocusedToggle')}, ${jsText('globals.notifyFocusedHint')}, g.notifyWhenFocused, (value) => setGlobal('notifyWhenFocused', value)),
    toggleRow('g-click', ${jsText('clickSoundToggle')}, ${jsText('globals.clickHint')}, g.clickSoundEnabled, (value) => setGlobal('clickSoundEnabled', value)),
    toggleRow('g-name-tip', ${jsText('nameTooltipToggle')}, ${jsText('globals.nameTipHint')}, g.nameTooltipEnabled, (value) => setGlobal('nameTooltipEnabled', value)),
    toggleRow('g-auto-silent', ${jsText('automationSilentToggle')}, ${jsText('globals.autoSilentHint')}, g.automationSilent, (value) => setGlobal('automationSilent', value)),
    toggleRow('g-whisper-image', ${jsText('whisperImageToggle')}, ${jsText('globals.whisperImageHint')}, g.whisperImageEnabled, (value) => setGlobal('whisperImageEnabled', value)),
    toggleRow('g-chat-image', ${jsText('chatImageToggle')}, ${jsText('globals.chatImageHint')}, g.chatImageEnabled, (value) => setGlobal('chatImageEnabled', value)),
    toggleRow('g-chat-anim', ${jsText('chatAnimationToggle')}, ${jsText('globals.chatAnimHint')}, g.chatAnimationEnabled, (value) => setGlobal('chatAnimationEnabled', value)),
    toggleRow('g-confine', ${jsText('confineToggle')}, ${jsText('globals.confineHint')}, g.confineToScreen, (value) => setGlobal('confineToScreen', value)),
    toggleRow('g-tray', ${jsText('globals.tray')}, ${jsText('globals.trayHint')}, g.trayEnabled, (value) => setGlobal('trayEnabled', value)),
  ]);
}

function environmentCard() {
  const g = state.globals;
  const feedback = make('p', { class: 'fieldHint', text: '', hidden: true });
  const show = (text) => {
    feedback.textContent = text;
    feedback.hidden = false;
  };
  const input = make('input', { type: 'text', id: 'g-env-city', value: g.environmentCity || '' });
  input.placeholder = ${jsText('environmentCityPlaceholder')};
  input.addEventListener('input', () => {
    setGlobal('environmentCity', input.value);
    markDirty(true);
    feedback.hidden = true;
  });
  // 检测走宿主已有的环境查询（不带 pet = 纯查询，不点亮气泡），把 IP 定位结果回填。
  // 必带 fresh=1：不带就会读到 10 分钟内的缓存定位，用户点了检测却拿到旧城市。
  // 必带 ip=1：不带就会把配置里已填的城市原样回显，检测按钮等于没作用。
  // 回填后不自动保存——用户可能还要改，统一走页面底部的保存。
  const detect = button(${jsText('environmentDetect')}, () => {
    detect.textContent = ${jsText('globals.detecting')};
    detect.disabled = true;
    callApi('POST', '/environment?fresh=1&ip=1')
      .then((facts) => {
        if (!facts || typeof facts.city !== 'string' || !facts.city) {
          show(${jsText('globals.detectNoCity')});
          return;
        }
        input.value = facts.city;
        setGlobal('environmentCity', facts.city);
        markDirty(true);
        show(fmt(${jsText('globals.detected')}, { city: facts.city }));
      })
      .catch((error) => show(fmt(${jsText('globals.detectFailed')}, { error: error && error.message ? error.message : String(error) })))
      .finally(() => {
        detect.textContent = ${jsText('environmentDetect')};
        detect.disabled = false;
      });
  });
  return card(${jsText('environmentTitle')}, ${jsText('globals.envHint')}, [
    fieldRow('g-env-city', ${jsText('environmentCityLabel')}, make('div', { class: 'row' }, [input, detect]), ${jsText('environmentCityHint')}),
    feedback,
  ]);
}

function voiceCard() {
  const g = state.globals;
  // 运行时目录优先：宿主注册了 Edge / DeepSeek 就都列出来；拉不到回落构建期的内置清单
  const voices = state.voiceOptions && state.voiceOptions.length > 0
    ? state.voiceOptions
    : VOICES.map((voice) => ({ id: voice.id, name: voice.name, tag: voice.tag, provider: voice.provider }));
  const speechProviders = state.speechProviders || [];
  return card(${jsText('globals.voiceTitle')}, ${jsText('globals.voiceHint')}, [
    toggleRow('g-voice', ${jsText('voiceEnabled')}, ${jsText('globals.voiceManualHint')}, g.voiceEnabled, (value) => setGlobal('voiceEnabled', value)),
    selectField('g-voice-name', ${jsText('voiceNameLabel')}, g.voiceName, voices.map((voice) => ({ value: voice.id, label: voice.name + (voice.tag ? ' · ' + voice.tag : ''), group: voice.provider })), (value) => setGlobal('voiceName', value)),
    numberField('g-voice-volume', ${jsText('globals.volume')}, g.voiceVolume, (value) => setGlobal('voiceVolume', clampNumber(value, 0, 1, 1)), { min: 0, max: 1, step: 0.05 }),
    toggleRow('g-voice-whisper', ${jsText('globals.voiceWhisper')}, ${jsText('globals.voiceWhisperHint')}, g.voiceWhisperEnabled, (value) => setGlobal('voiceWhisperEnabled', value)),
    toggleRow('g-voice-todo', ${jsText('globals.voiceTodo')}, ${jsText('globals.voiceTodoHint')}, g.voiceTodoEnabled, (value) => setGlobal('voiceTodoEnabled', value)),
    toggleRow('g-voice-notify', ${jsText('voiceNotifyEnabled')}, ${jsText('globals.voiceNotifyHint')}, g.voiceNotifyEnabled, (value) => setGlobal('voiceNotifyEnabled', value)),
    selectField('g-speech-provider', ${jsText('speechProviderLabel')}, g.speechProvider, speechProviders.map((item) => ({ value: item.id, label: item.name })), (value) => setGlobal('speechProvider', value), ${jsText('globals.speechHint')}),
  ]);
}

function fontCard() {
  const g = state.globals;
  return card(${jsText('fontTitle')}, ${jsText('globals.fontHint')}, [
    selectField('g-font-family', ${jsText('fontFamilyLabel')}, g.font.family, FONT_IDS.map((id) => ({ value: id, label: id })), (value) => { g.font = Object.assign({}, g.font, { family: value }); }),
    numberField('g-font-size', ${jsText('fontSizeLabel')}, g.font.size, (value) => { g.font = Object.assign({}, g.font, { size: clampNumber(value, 4, 200, 21) }); }, { min: 4, max: 200, step: 1, hint: ${jsText('globals.fontSizeHint')} }),
    toggleRow('g-font-follow', ${jsText('fontFollowToggle')}, ${jsText('globals.fontFollowHint')}, g.font.followPet, (value) => { g.font = Object.assign({}, g.font, { followPet: value }); }),
  ]);
}

function physicsCard() {
  const g = state.globals;
  return card(${jsText('globals.physicsTitle')}, ${jsText('globals.physicsHint')}, [
    make('div', { class: 'grid2' }, [
      numberField('g-gravity', ${jsText('globals.gravity')}, g.physics.gravity, (value) => { g.physics = Object.assign({}, g.physics, { gravity: clampNumber(value, 0, 10000, 1400) }); }, { min: 0, max: 10000, step: 10 }),
      numberField('g-restitution', ${jsText('globals.restitution')}, g.physics.restitution, (value) => { g.physics = Object.assign({}, g.physics, { restitution: clampNumber(value, 0, 1, 0.78) }); }, { min: 0, max: 1, step: 0.01 }),
    ]),
    make('div', { class: 'grid2' }, [
      numberField('g-friction', ${jsText('globals.friction')}, g.physics.groundFriction, (value) => { g.physics = Object.assign({}, g.physics, { groundFriction: clampNumber(value, 0, 30, 2.5) }); }, { min: 0, max: 30, step: 0.1 }),
      numberField('g-power', ${jsText('physics.throwPower')}, g.physics.throwPower, (value) => { g.physics = Object.assign({}, g.physics, { throwPower: clampNumber(value, 0.1, 5, 1) }); }, { min: 0.1, max: 5, step: 0.1 }),
    ]),
    toggleRow('g-ceiling', ${jsText('physicsCeilingBounce')}, ${jsText('globals.ceilingHint')}, g.physics.ceilingBounce !== false, (value) => { g.physics = Object.assign({}, g.physics, { ceilingBounce: value }); }),
    toggleRow('g-collide', ${jsText('globals.collide')}, ${jsText('globals.collideHint')}, g.physics.petCollision !== false, (value) => { g.physics = Object.assign({}, g.physics, { petCollision: value }); }),
    toggleRow('g-spring', ${jsText('physicsDragSpring')}, ${jsText('globals.springHint')}, g.physics.dragSpring !== false, (value) => { g.physics = Object.assign({}, g.physics, { dragSpring: value }); }),
  ]);
}

function motionCard() {
  const g = state.globals;
  const weights = g.animationWeights;
  const actionId = 'g-motion-action';
  const actionValue = () => String(Math.max(0, 100 - weights.idle - weights.turn - weights.move));
  const syncAction = () => {
    const node = byId(actionId);
    if (node) node.value = actionValue();
  };
  const weightField = (key, label) =>
    numberField('g-motion-' + key, label, weights[key], (value) => {
      const others = weights.idle + weights.turn + weights.move - weights[key];
      const max = Math.max(0, 100 - others);
      weights[key] = Math.round(Math.min(Math.max(value, 0), max));
      syncAction();
    }, { min: 0, max: 100, step: 1 });
  return card(${jsText('motionTitle')}, ${jsText('globals.motionHint')}, [
    make('div', { class: 'grid2' }, [
      weightField('idle', ${jsText('globals.motionIdle')}),
      weightField('turn', ${jsText('globals.motionTurn')}),
      weightField('move', ${jsText('globals.motionMove')}),
      numberField(actionId, ${jsText('globals.motionAction')}, actionValue(), () => {}, { min: 0, max: 100, step: 1, readOnly: true }),
    ]),
  ]);
}

function modelCard() {
  const g = state.globals;
  return card(${jsText('globals.contextTitle')}, ${jsText('globals.contextHint')}, [
    make('div', { class: 'grid2' }, [
      numberField('g-memory', ${jsText('globals.memoryRounds')}, g.chatMemoryRounds, (value) => setGlobal('chatMemoryRounds', Math.round(clampNumber(value, 0, 100, 0))), { min: 0, max: 100, step: 1, hint: ${jsText('globals.memoryRoundsHint')} }),
      numberField('g-image-limit', ${jsText('globals.imageLimit')}, g.chatImageLimit, (value) => setGlobal('chatImageLimit', Math.round(clampNumber(value, 0, 50, 0))), { min: 0, max: 50, step: 1, hint: ${jsText('globals.imageLimitHint')} }),
    ]),
  ]);
}

function memoryCard() {
  const g = state.globals;
  const memoryProviders = state.memoryProviders || [];
  const isPowerContext = g.memory.provider === POWERCONTEXT_ID;
  // PowerContext 的参数只属于它：选中别家时整块隐藏。用 hidden 切换而不是整卡重渲染——
  // 重渲染会把正在输入的光标位置丢掉。
  const details = make('div', { class: 'grid2', hidden: !isPowerContext }, [
    textField('g-pc-endpoint', ${jsText('powercontextEndpointLabel')}, g.memory.powercontext.endpoint, (value) => {
      g.memory.powercontext = Object.assign({}, g.memory.powercontext, { endpoint: value });
    }, { hint: ${jsText('powercontextEndpointHint')} }),
    textField('g-pc-token', ${jsText('powercontextTokenLabel')}, g.memory.powercontext.token, (value) => {
      g.memory.powercontext = Object.assign({}, g.memory.powercontext, { token: value });
    }, { secret: true, hint: ${jsText('powercontextTokenHint')} }),
    textField('g-pc-recent', ${jsText('recentScopeLabel')}, g.memory.powercontext.recentScope, (value) => {
      g.memory.powercontext = Object.assign({}, g.memory.powercontext, { recentScope: value });
    }, { hint: ${jsText('recentScopeHint')} }),
  ]);
  const optimize = make('div', { hidden: !isPowerContext }, [
    toggleRow('g-pc-optimize', ${jsText('optimizeQuery')}, ${jsText('globals.optimizeHint')}, g.memory.powercontext.optimizeQuery, (value) => {
      g.memory.powercontext = Object.assign({}, g.memory.powercontext, { optimizeQuery: value });
    }),
  ]);
  return card(${jsText('memoryTitle')}, ${jsText('globals.memoryHint')}, [
    selectField('g-memory-provider', ${jsText('globals.memoryProvider')}, g.memory.provider, memoryProviders.map((item) => ({ value: item.id, label: item.name })), (value) => {
      g.memory.provider = value;
      const show = value === POWERCONTEXT_ID;
      details.hidden = !show;
      optimize.hidden = !show;
    }, ${jsText('globals.memoryProviderHint')}),
    details,
    optimize,
  ]);
}

function pathRows() {
  const meta = state.meta || {};
  const rows = [];
  const pairs = [[${jsText('paths.user')}, meta.user], [${jsText('paths.default')}, meta.default], [${jsText('paths.animations')}, meta.animations], [${jsText('paths.memes')}, meta.memes], [${jsText('paths.todos')}, meta.todos], [${jsText('paths.logs')}, meta.logs]];
  for (const pair of pairs) {
    if (!pair[1]) continue;
    rows.push(make('div', { class: 'pathRow' }, [
      make('span', { class: 'pathKey', text: pair[0] }),
      make('span', { class: 'pathValue', text: String(pair[1]), title: String(pair[1]) }),
    ]));
  }
  if (Array.isArray(meta.storage)) {
    for (const item of meta.storage) {
      if (!item || !item.path) continue;
      rows.push(make('div', { class: 'pathRow' }, [
        make('span', { class: 'pathKey', text: item.exists === false ? ${jsText('paths.missing')} : ${jsText('paths.exists')} }),
        make('span', { class: 'pathValue', text: String(item.path), title: String(item.path) }),
      ]));
    }
  }
  return rows.length ? rows : [make('p', { class: 'empty', text: ${jsText('paths.none')} })];
}

function advancedCard() {
  return card(${jsText('globals.advancedTitle')}, ${jsText('globals.advancedHint')}, [
    make('div', {}, pathRows()),
    make('div', { class: 'testRow' }, [button(${jsText('globals.sync')}, syncFromDefault)]),
  ]);
}

async function syncFromDefault() {
  const confirmed = await confirmDialog({
    title: ${jsText('globals.sync')},
    text: ${jsText('globals.syncText')},
    confirmLabel: ${jsText('globals.syncConfirm')},
    danger: true,
  });
  if (!confirmed) return;
  const status = byId('pet-status');
  const languageBefore = configLanguage(state.config);
  setStatus(status, ${jsText('globals.syncing')});
  try {
    const merged = await callApi('POST', '/config');
    initDrafts(merged);
    markDirty(false);
    // 覆盖可能把语言设置换回默认：换了就整页按新语言重载。
    if (configLanguage(merged) !== languageBefore) {
      location.reload();
      return;
    }
    renderPetsPanel();
    setStatus(status, ${jsText('globals.synced')}, 'ok');
  } catch (error) {
    setStatus(status, error && error.message ? error.message : String(error), 'error');
  }
}
`;
}
