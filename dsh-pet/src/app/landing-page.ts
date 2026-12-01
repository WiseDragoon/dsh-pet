/**
 * 独立应用的落地页：版本、端口、宠物清单与配置文件位置，按渲染时的宠物语言出 zh / en 与 `<html lang>`。
 * 只拼 HTML，不读配置——数据由 main.ts 的状态接口给出；外部值与文案一律转义后再拼。
 * @module dsh-pet/src/app/landing-page
 */
import { createTranslator, formatText, getPetLang, localeTagOf } from '../shared/lang.ts';
import { escapeHtml } from '../standalone/html.ts';
import { en, zh, type Key } from './locales.ts';

/** 按当前语言取落地页文案。 */
const t = createTranslator({ zh, en });

/** 落地页展示的状态；字段与 /health 的状态接口同名。 */
export interface LandingInfo {
  readonly version: unknown;
  readonly configFile: unknown;
  readonly pets: ReadonlyArray<Readonly<Record<string, unknown>>>;
}

/** 取文案并转义成可直接拼进 HTML 的文本。 */
function html(key: Key): string {
  return escapeHtml(t(key));
}

/** 一只宠物的清单行：名字（显示位置）。 */
function petLine(pet: Readonly<Record<string, unknown>>): string {
  return `<li>${escapeHtml(t('petLine', { name: String(pet.name ?? pet.id), display: String(pet.display) }))}</li>`;
}

/**
 * 渲染落地页。
 *
 * @param info - 状态接口给出的版本、配置文件与宠物清单；配置读不出来时宠物为空。
 * @param port - 本机服务的实际端口。
 * @returns 完整 HTML 文档。
 */
export function renderLandingPage(info: LandingInfo, port: number): string {
  const petLines = info.pets.length ? info.pets.map(petLine).join('') : `<li>${html('noPets')}</li>`;
  // 动作名要加粗：先转义整句，再把占位符换成带标签的动作名，标签本身不经转义。
  const aiNote = formatText(html('aiNote'), { action: `<strong>${html('aiAction')}</strong>` });
  return `<!doctype html>
<html lang="${localeTagOf(getPetLang())}"><head><meta charset="utf-8"><title>dsh-pet</title>
<style>
  body{font:14px/1.7 "Segoe UI",system-ui,sans-serif;margin:0;padding:32px;background:#f6f8fa;color:#1f2328}
  main{max-width:720px;margin:0 auto;background:#fff;border:1px solid #d0d7de;border-radius:12px;padding:28px 32px}
  h1{font-size:20px;margin:0 0 4px} .sub{color:#656d76;margin-bottom:20px}
  h2{font-size:14px;margin:22px 0 6px} code{background:#f6f8fa;border:1px solid #d0d7de;border-radius:6px;padding:1px 6px;font-size:12px}
  ul{margin:6px 0;padding-left:20px} a{color:#0969da}
</style></head>
<body><main>
  <h1>${html('heading')}</h1>
  <div class="sub">${escapeHtml(t('meta', { version: String(info.version), port }))}</div>
  <h2>${html('petsTitle')}</h2><ul>${petLines}</ul>
  <h2>${html('configTitle')}</h2>
  <p><code>${escapeHtml(String(info.configFile))}</code></p>
  <p>${html('configNote')}</p>
  <h2>${html('aiTitle')}</h2>
  <p>${aiNote}</p>
  <h2>${html('statusTitle')}</h2>
  <p><a href="/health">/health</a> · <a href="/standalone-ai/">${html('settingsLink')}</a></p>
</main></body></html>`;
}
