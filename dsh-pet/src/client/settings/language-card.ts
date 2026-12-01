/**
 * 语言卡：宠物自己的界面与台词用哪种语言（跟随 DSH / 中文 / English）。
 * 与其余全局默认同语义：只改本地状态，随「保存」整包写入；宿主保存后重新解析语言并推给各端。
 * @module dsh-pet/src/client/settings/language-card
 */
import type { FunctionComponent } from 'react';
import { LANGUAGE_SETTINGS, type LanguageSetting } from '../../shared/lang.ts';
import type { SettingsRuntime } from './runtime.ts';
import { makeUiKit } from './ui.ts';
import { makeSelect } from './panel/select.ts';

/** 语言卡的输入。 */
export interface LanguageCardProps {
  /** 保存中或配置未就绪时禁用下拉。 */
  readonly busy: boolean;
  readonly value: LanguageSetting;
  readonly onChange: (value: LanguageSetting) => void;
}

/**
 * 造语言卡。
 *
 * @param rt - 注入的 react 能力与翻译函数。
 * @returns 卡片组件。
 */
export function makeLanguageCard(rt: SettingsRuntime): FunctionComponent<LanguageCardProps> {
  const { h, t } = rt;
  const { cardHead, field } = makeUiKit({ h, t });
  const Select = makeSelect(rt);

  return function LanguageCard(props: LanguageCardProps) {
    return h('div', {
      className: 'dsh-pet-cfg__card',
      children: [
        cardHead(t('languageTitle'), t('languageHint')),
        h('div', {
          className: 'dsh-pet-cfg__grid2',
          children: [
            field(
              t('languageLabel'),
              h(Select, {
                label: t('languageLabel'),
                value: props.value,
                options: LANGUAGE_SETTINGS.map((id) => ({ id, label: t('language.' + id) })),
                disabled: props.busy,
                // 下拉回传的是字符串 id：只认取值域里的，别的值不可能来自本卡，直接忽略
                onChange: (id: string) => {
                  const next = LANGUAGE_SETTINGS.find((item) => item === id);
                  if (next !== undefined) props.onChange(next);
                },
              }),
            ),
          ],
        }),
      ],
    });
  };
}
