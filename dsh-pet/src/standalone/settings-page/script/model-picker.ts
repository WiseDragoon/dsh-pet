/**
 * 模型字段的可手填下拉：输入框持有值，右侧箭头拉取候选并弹出菜单。
 *
 * 拉到的列表只留在内存，地址或协议一改就作废，避免拿 A 家的模型去配 B 家。
 * @module dsh-pet/src/standalone/settings-page/script/model-picker
 */
import { jsText } from '../translate.ts';

/** 生成模型选择片段。 */
export function modelPickerScript(): string {
  return `
const AI_MODELS_URL = '/standalone-ai/models';

/** 上一次拉到的候选；null 表示还没拉过，需要先请求。 */
let modelOptions = null;

function modelLabel(model) {
  return model.name && model.name !== model.id ? fmt(${jsText('common.nameWithId')}, { name: model.name, id: model.id }) : model.id;
}

function openModelMenu(trigger) {
  if (!modelOptions) return;
  openSelectMenu(
    trigger,
    modelOptions,
    byId('model').value.trim(),
    (picked) => {
      byId('model').value = picked;
      markDirty(true);
      setStatus(byId('model-result'), ${jsText('model.picked')}, 'ok');
    },
    byId('model-combo'),
    // 上百个模型时手翻不现实：顶部给一个过滤框，输入即筛。
    ${jsText('model.search')},
  );
}

function forgetModelOptions() {
  modelOptions = null;
  setStatus(byId('model-result'), '');
}

async function fetchModelOptions(trigger) {
  const result = byId('model-result');
  trigger.disabled = true;
  setStatus(result, ${jsText('model.loading')});
  try {
    const response = await fetch(AI_MODELS_URL, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'X-DSH-Pet-Token': TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: currentService,
        protocol: draftProtocol(),
        baseUrl: byId('baseUrl').value.trim(),
        apiKey: needsKey(currentService) ? byId('apiKey').value : '',
      }),
    });
    if (response.status === 403) throw new Error(${jsText('request.tokenExpired')});
    const data = await response.json().catch(() => null);
    if (!data) throw new Error(${jsText('request.noResult')});
    if (!data.ok) throw new Error(data.message || ${jsText('model.fetchFailed')});
    const models = data.models || [];
    if (!models.length) {
      setStatus(result, ${jsText('model.empty')}, 'error');
      return;
    }
    modelOptions = models.map((model) => ({ value: model.id, label: modelLabel(model) }));
    setStatus(result, fmt(${jsText('model.fetched')}, { n: models.length }), 'ok');
    openModelMenu(trigger);
  } catch (error) {
    setStatus(result, error && error.message ? error.message : String(error), 'error');
  } finally {
    trigger.disabled = false;
  }
}

function wireModelPicker() {
  const toggle = byId('model-toggle');
  if (!toggle) return;
  toggle.append(chevron());
  toggle.addEventListener('click', () => {
    if (modelOptions) openModelMenu(toggle);
    else void fetchModelOptions(toggle);
  });
  byId('baseUrl').addEventListener('input', forgetModelOptions);
}
`;
}
