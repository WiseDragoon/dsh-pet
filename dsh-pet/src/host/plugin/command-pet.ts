/**
 * 斜杠命令 /pet：按 id 或名字切换当前桌宠。
 * @module dsh-pet/src/host/plugin/command-pet
 */
import { noticeText } from '../locales/index.ts';
import type { BalancePoll } from './balance-poll.ts';
import type { ChatMemory } from './chat-memory.ts';
import { registerLocalizedCommand } from './command-lang.ts';
import type { HostContext } from './context.ts';

/** 桌宠选择命令的输入。 */
export type CommandPetInput = {
  /** 宿主上下文（apply 收到的那一个）。 */
  ctx: HostContext;
} & Pick<BalancePoll, 'effectivePetList'> &
  Pick<BalancePoll, 'petDisplayName'> &
  Pick<BalancePoll, 'resolveActivePetId'> &
  Pick<ChatMemory, 'setActivePetId'>;

/** 命令回执：与 DSH 的 CommandResult 同形。 */
type PetCommandResult = { kind: 'success' | 'error'; text: string };

/**
 * /pet 的处理器：空参数报当前桌宠，否则按 id、再按唯一名字切换；回执文案按调用时的语言取。
 *
 * @param deps - 宠物列表、显示名与当前桌宠的读写。
 * @returns 接收命令原始参数、返回回执的处理器。
 */
export function petCommandHandler(
  deps: Omit<CommandPetInput, 'ctx'>,
): (invocation: { rawInput: string }) => PetCommandResult {
  const { effectivePetList, petDisplayName, resolveActivePetId, setActivePetId } = deps;
  return ({ rawInput }) => {
    const arg = rawInput.trim();
    let eff: Record<string, unknown>[];
    try {
      eff = effectivePetList();
    } catch {
      eff = [];
    }
    if (!arg) {
      const cur = resolveActivePetId();
      const found = eff.find((p) => String(p.id) === cur);
      const name = found ? petDisplayName(found) : cur || noticeText('pet.none');
      return { kind: 'success', text: noticeText('pet.current', { name }) };
    }
    const byId = eff.find((p) => String(p.id) === arg);
    if (byId) {
      setActivePetId(String(byId.id));
      return { kind: 'success', text: noticeText('pet.selected', { name: petDisplayName(byId) }) };
    }
    const byName = eff.filter((p) => petDisplayName(p) === arg);
    if (byName.length === 1) {
      setActivePetId(String(byName[0].id));
      return { kind: 'success', text: noticeText('pet.selected', { name: petDisplayName(byName[0]) }) };
    }
    if (byName.length > 1) {
      const ids = byName.map((p) => String(p.id)).join(noticeText('pet.idSeparator'));
      return { kind: 'error', text: noticeText('pet.ambiguous', { arg, count: byName.length, ids }) };
    }
    return { kind: 'error', text: noticeText('pet.notFound', { arg }) };
  };
}

/** 注册桌宠选择命令；说明与提示随语言重注册，清理由 ctx.effect 收集。 */
export function registerPetCommand(deps: CommandPetInput): void {
  // /pet 斜杠命令：选择「当前桌宠」（/chat 对话的目标）。浏览器端另有 commandUi 装饰的选择框
  // （裸输 /pet 回车或菜单点选时弹出，选中后提交 /pet <id> 走同一 handler）；手输参数认 id 或名字
  // （name 可重复：唯一命中才认，重名报错列出候选 id）。
  const handler = petCommandHandler(deps);
  registerLocalizedCommand(
    deps.ctx,
    () => ({
      name: 'pet',
      description: noticeText('pet.description'),
      input: { hint: noticeText('pet.hint') },
      handler,
    }),
    'dsh-pet: /pet command',
  );
}
