/**
 * 设置页 HTML 外壳：左侧固定分区导航 + 右侧内容区，配置页把桌宠与 AI 两块合并在一处。
 *
 * 页面只在本机回环上由 ./server 提供；CSP 是 `style-src 'self'`，所以这里不许出现内联样式，
 * 也不许内联脚本。桌宠配置面板的内容依赖 GET /config，初始只有一句占位文案。
 * 图标走设置页自己的公开资源路径（/standalone-ai/icon.png），内容读自包内 assets/logo.png，
 * 不复制第二份图；不能用插件路由 /logo——浏览器取 favicon 不带 Origin 也不带令牌，会被判成文件来源而 403。
 * 导航项以 `data-tab` 声明，脚本按约定找 `panel-<tab>`，新增分区只需照此加一对按钮与面板。
 * 文案与 `<html lang>` 按渲染时的宠物语言生成；对话面板脚本读 `<html lang>` 跟随同一种语言。
 * @module dsh-pet/src/standalone/settings-page/chrome
 */
import { getPetLang, localeTagOf } from '../../shared/lang.ts';
import { escapeHtml } from '../html.ts';
import { t, type PageKey } from './translate.ts';

/** 取文案并转义成可直接拼进 HTML 文本或属性值的字符串。 */
function html(key: PageKey): string {
  return escapeHtml(t(key));
}

/** 按当前宠物语言渲染设置页 HTML。 */
export function renderSettingsPage(): string {
  return `<!doctype html>
<html lang="${localeTagOf(getPetLang())}"><head><meta charset="utf-8"><base href="/"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${html('shell.title')}</title><link rel="icon" type="image/png" href="/standalone-ai/icon.png"><link rel="stylesheet" href="/standalone-ai/settings.css">
<script src="/standalone-ai/settings.js" defer></script><script src="/standalone-ai/chat-panel.js" defer></script></head><body>
<main class="shell">
<aside class="side">
<div class="brand"><img class="brandLogo" src="/standalone-ai/icon.png" alt=""><span>${html('shell.brand')}</span></div>
<nav class="nav" aria-label="${html('shell.navAria')}"><div class="navList" role="tablist">
<button type="button" class="navCell" role="tab" id="tab-chat" data-tab="chat" data-title="${html('shell.tabChat')}" aria-controls="panel-chat" aria-selected="true"><svg class="navGlyph" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3.4h10a1.1 1.1 0 0 1 1.1 1.1v5.6A1.1 1.1 0 0 1 13 11.2H8.2L5 13.6v-2.4H3a1.1 1.1 0 0 1-1.1-1.1V4.5A1.1 1.1 0 0 1 3 3.4Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg><span class="navLabel">${html('shell.tabChat')}</span></button>
<button type="button" class="navCell" role="tab" id="tab-config" data-tab="config" data-title="${html('shell.tabConfig')}" aria-controls="panel-config" aria-selected="false"><svg class="navGlyph" viewBox="0 0 16 16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M2.6 4.6h10.8M2.6 11.4h10.8"/><circle cx="6.2" cy="4.6" r="1.6" fill="currentColor" stroke="none"/><circle cx="9.8" cy="11.4" r="1.6" fill="currentColor" stroke="none"/></g></svg><span class="navLabel">${html('shell.tabConfig')}</span></button>
</div></nav>
<div class="sideFoot">${html('shell.mode')}</div>
</aside>
<div class="main">
<div class="topbar"><h1 class="pageTitle" id="page-title">${html('shell.tabChat')}</h1><span class="dirty" id="dirty" hidden>${html('shell.unsaved')}</span></div>
<div class="options">
<section class="panel" id="panel-config" role="tabpanel" aria-labelledby="tab-config" hidden>
<div class="scroll">
<div id="pet-cards"><p class="empty">${html('pets.loading')}</p></div>
<div class="footer"><p class="status" id="pet-status" role="status" aria-live="polite"></p><button class="btn primary" id="pet-save" type="button" disabled>${html('save')}</button></div>
<form id="settings" aria-describedby="privacy">
<div class="card"><div class="cardHead"><h2 class="cardTitle">${html('ai.cardTitle')}</h2></div>
<p class="cardHint">${html('ai.cardHint')}</p>
<div class="field"><span class="fieldLabel" id="service-label">${html('ai.serviceLabel')}</span><div id="service-host"></div><p class="fieldHint" id="service-note">${html('ai.serviceNote')}</p></div>
<div class="field" id="protocol-field"><span class="fieldLabel" id="protocol-label">${html('ai.protocolLabel')}</span><div id="protocol-host"></div></div>
<div class="field" id="baseurl-field"><label for="baseUrl">${html('ai.baseUrlLabel')}</label><input id="baseUrl" name="baseUrl" type="url" placeholder="https://example.com/v1" maxlength="2048" spellcheck="false" aria-describedby="endpoint-note"><p class="fieldHint" id="endpoint-note">${html('ai.baseUrlNote')}</p></div>
<div class="field"><label for="model">${html('ai.modelLabel')}</label><div class="combo" id="model-combo"><input id="model" name="model" type="text" maxlength="200" placeholder="${html('ai.modelPlaceholder')}" spellcheck="false" aria-describedby="model-note"><button id="model-toggle" class="comboToggle" type="button" aria-label="${html('ai.modelToggleAria')}" aria-haspopup="listbox" aria-expanded="false"></button></div><p class="fieldHint" id="model-note">${html('ai.modelNote')}</p><p class="status" id="model-result" role="status" aria-live="polite"></p></div>
<div class="field" id="key-field"><label for="apiKey"><span id="key-label">${html('ai.keyLabel')}</span> <span class="hintInline" id="key-state">${html('ai.keyUnread')}</span></label><input id="apiKey" name="apiKey" type="password" autocomplete="new-password" maxlength="8192" placeholder="${html('ai.keyPlaceholder')}" aria-describedby="key-note"><div class="keyActions" id="key-actions" hidden><button id="key-delete" class="btn ghost" type="button">${html('ai.keyDelete')}</button></div><p id="key-note" class="fieldHint">${html('ai.keyNote')}</p></div>
<div class="field"><label for="deepseekApiKey">${html('ai.voiceKeyLabel')} <span class="hintInline" id="deepseek-key-state">${html('ai.keyUnread')}</span></label><input id="deepseekApiKey" name="deepseekApiKey" type="password" autocomplete="new-password" maxlength="4096" placeholder="${html('ai.keyPlaceholder')}" aria-describedby="deepseek-key-note"><div class="keyActions" id="deepseek-key-actions" hidden><button id="deepseek-key-delete" class="btn ghost" type="button">${html('ai.voiceKeyDelete')}</button></div><p id="deepseek-key-note" class="fieldHint">${html('ai.voiceKeyNote')}</p></div>
<div class="field"><p class="fieldHint" id="balance-note">${html('ai.balanceNote')}</p><div class="testRow"><button id="balance-btn" class="btn ghost" type="button" disabled>${html('ai.balanceCheck')}</button><span id="balance-result" class="status" role="status" aria-live="polite"></span></div></div>
<div class="testRow"><button id="test-btn" class="btn" type="button">${html('ai.test')}</button><span id="test-result" class="status" role="status" aria-live="polite"></span></div>
</div>
<p id="privacy" class="fineprint">${html('ai.privacy')}</p>
<div class="footer"><p class="status" id="status" role="status" aria-live="polite">${html('ai.loading')}</p><button id="save" class="btn primary" type="submit" disabled>${html('save')}</button></div>
</form>
</div>
</section>
<section class="panel" id="panel-chat" role="tabpanel" aria-labelledby="tab-chat">
<div class="pet-chat-host" id="pet-chat-root"></div>
</section>
</div>
</div>
</main>
<noscript>${html('shell.noscript')}</noscript>
</body></html>`;
}
