/**
 * 单只宠物的卡片：选择器、增删与这只宠物的字段编辑（含头像行与人设）。
 *
 * 只改 state.pets 里的草稿，不直接写盘——保存与草稿装配见 ./pets。
 * @module dsh-pet/src/standalone/settings-page/script/pet-card
 */
import { jsText } from '../translate.ts';

/** 生成宠物卡片片段。 */
export function petCardScript(): string {
  return `
function petBar() {
  const list = currentPets();
  const options = list.map((pet, index) => ({ value: String(index), label: fmt(${jsText('common.nameWithId')}, { name: pet.name || pet.id, id: pet.id }) }));
  const picker = createSelect(options, String(state.petIndex), (value) => {
    state.petIndex = Number(value);
    renderPetsPanel();
  });
  picker.root.id = 'pet-picker';
  picker.root.firstElementChild.setAttribute('aria-label', ${jsText('petCard.pickerAria')});
  return make('div', { class: 'petBar' }, [
    picker.root,
    button(${jsText('petCard.add')}, addPet),
    button(${jsText('remove')}, removePet, { danger: true }),
  ]);
}

function addPet() {
  const list = currentPets();
  let index = list.length + 1;
  let id = (state.entry === 'main' ? 'pet-' : '') + index;
  while (list.some((pet) => pet.id === id)) {
    index += 1;
    id = (state.entry === 'main' ? 'pet-' : '') + index;
  }
  list.push({
    id: id,
    name: ${jsText('petCard.newName')},
    size: 462,
    display: 'none',
    balanceEnabled: true,
    whisperEnabled: true,
    workStatusEnabled: true,
    fixedEnabled: false,
    position: { corner: 'bottom-right', marginX: 40, marginY: 40 },
  });
  state.petIndex = list.length - 1;
  markDirty(true);
  renderPetsPanel();
}

async function removePet() {
  const list = currentPets();
  const pet = list[state.petIndex];
  if (!pet) return;
  if (list.length <= 1) {
    await confirmDialog({
      title: ${jsText('petCard.lastTitle')},
      text: state.entry === 'main' ? ${jsText('petCard.lastMain')} : ${jsText('petCard.lastPack')},
      confirmLabel: ${jsText('ok')},
      cancelLabel: null,
    });
    return;
  }
  const confirmed = await confirmDialog({
    title: ${jsText('petCard.removeTitle')},
    text: fmt(${jsText('petCard.removeText')}, { name: pet.name || pet.id }),
    confirmLabel: ${jsText('remove')},
    danger: true,
  });
  if (!confirmed) return;
  list.splice(state.petIndex, 1);
  state.petIndex = Math.max(0, Math.min(state.petIndex, list.length - 1));
  markDirty(true);
  renderPetsPanel();
}

function petCard() {
  const list = currentPets();
  const pet = list[state.petIndex];
  if (!pet) {
    return card(${jsText('petCard.title')}, null, [
      make('p', { class: 'empty', text: ${jsText('petCard.empty')} }),
      make('div', { class: 'testRow' }, [button(${jsText('petCard.add')}, addPet)]),
    ]);
  }
  if (!pet.position) pet.position = { corner: 'bottom-right', marginX: 40, marginY: 40 };
  const sizePercent = typeof pet.sizePercent === 'number' ? String(pet.sizePercent) : '';
  const children = [
    petBar(),
    avatarRow(pet),
    textField('pet-name', ${jsText('petCard.name')}, pet.name || '', (value) => { pet.name = value; }),
    textField('pet-id', ${jsText('petCard.id')}, pet.id, (value) => { pet.id = value.trim(); }, { disabled: true, hint: ${jsText('petCard.idHint')} }),
    make('div', { class: 'grid2' }, [
      numberField('pet-size', ${jsText('petCard.size')}, pet.size, (value) => { pet.size = value; }, { min: 1, step: 1 }),
      textField('pet-size-percent', ${jsText('petCard.sizePercent')}, sizePercent, (value) => {
        if (value.trim() === '') delete pet.sizePercent;
        else pet.sizePercent = Number(value);
      }, { hint: ${jsText('petCard.sizePercentHint')} }),
    ]),
    selectField('pet-display', ${jsText('displayLabel')}, pet.display, DISPLAYS.map((value) => ({ value: value, label: displayLabel(value) })), (value) => { pet.display = value; }, ${jsText('displayHint')}),
    make('div', { class: 'grid2' }, [
      selectField('pet-corner', ${jsText('petCard.corner')}, pet.position.corner, CORNERS.map((value) => ({ value: value, label: cornerLabel(value) })), (value) => { pet.position.corner = value; }),
      numberField('pet-margin-x', ${jsText('petCard.marginX')}, pet.position.marginX, (value) => { pet.position.marginX = value; }, { step: 1 }),
    ]),
    numberField('pet-margin-y', ${jsText('petCard.marginY')}, pet.position.marginY, (value) => { pet.position.marginY = value; }, { step: 1 }),
    toggleRow('pet-balance', ${jsText('balanceEnabled')}, ${jsText('petCard.balanceHint')}, pet.balanceEnabled !== false, (value) => { pet.balanceEnabled = value; }),
    toggleRow('pet-whisper', ${jsText('whisperEnabled')}, ${jsText('petCard.whisperHint')}, pet.whisperEnabled !== false, (value) => { pet.whisperEnabled = value; }),
    toggleRow('pet-work', ${jsText('workStatusEnabled')}, ${jsText('petCard.workHint')}, pet.workStatusEnabled !== false, (value) => { pet.workStatusEnabled = value; }),
    toggleRow('pet-fixed', ${jsText('petCard.fixed')}, ${jsText('petCard.fixedHint')}, pet.fixedEnabled === true, (value) => { pet.fixedEnabled = value; }),
    make('div', { class: 'field' }, [
      make('label', { for: 'pet-persona', text: ${jsText('petCard.persona')} }),
      personaWrap(pet),
      make('p', { class: 'fieldHint', text: personaHint() }),
      make('p', { class: 'fieldHint', text: ${jsText('petCard.personaNote')} }),
    ]),
  ];
  const entryName = state.entry === 'main' ? ${jsText('pets.mainEntry')} : state.entry;
  return card(${jsText('petCard.title')}, fmt(${jsText('petCard.hint')}, { entry: entryName }), children);
}

/** 条目人设提示：占位符里放的就是条目人设正文，这里只说规则。 */
function personaHint() {
  if (state.prompts[state.entry]) return ${jsText('petCard.personaFollow')};
  return ${jsText('petCard.personaNone')};
}

/** 人设输入框连同右下角的字数统计；占位符用条目人设全文。 */
function personaWrap(pet) {
  const wrap = make('div', { class: 'personaWrap' });
  const area = make('textarea', { id: 'pet-persona' });
  area.value = typeof pet.whisperPrompt === 'string' ? pet.whisperPrompt : '';
  area.maxLength = 4000;
  area.rows = 4;
  const entryPrompt = state.prompts[state.entry] || '';
  area.placeholder = entryPrompt || ${jsText('petCard.personaPlaceholder')};
  const count = make('span', { class: 'personaCount', text: fmt(${jsText('personaCount')}, { n: area.value.length }) });
  area.addEventListener('input', () => {
    const text = area.value.trim();
    if (text) pet.whisperPrompt = area.value;
    else delete pet.whisperPrompt;
    count.textContent = fmt(${jsText('personaCount')}, { n: area.value.length });
    markDirty(true);
  });
  wrap.append(area, count);
  return wrap;
}
`;
}
