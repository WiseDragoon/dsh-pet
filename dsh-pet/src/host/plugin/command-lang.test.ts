/**
 * 斜杠命令语言跟随的契约测试：语言一变就撤旧注册、按新语言重注册，清理后不再跟随。
 */
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { getPetLang, resetPetLang, setPetLang } from '../../shared/lang.ts';
import { setDefaultLogger } from '../log-file.ts';
import { followPetLang, registerLocalizedCommand } from './command-lang.ts';

/** 命令定义替身：description 写注册那一刻的语言，用来验证「注册时现取」。 */
interface FakeDefinition {
  readonly name: string;
  readonly description: string;
}

/** 记录现存注册的命令注册表替身；同名同时存在两份时抛错（与 DSH 的注册表一致）。 */
function fakeCommands(): { register: (definition: unknown) => () => void; live: () => FakeDefinition[] } {
  const live = new Set<FakeDefinition>();
  return {
    register(definition) {
      const def = definition as FakeDefinition;
      if ([...live].some((item) => item.name === def.name)) throw new Error(`command "${def.name}" already registered`);
      live.add(def);
      return () => {
        live.delete(def);
      };
    },
    live: () => [...live],
  };
}

afterEach(() => {
  resetPetLang();
});

describe('followPetLang', () => {
  test('语言切换 → 撤掉旧注册、按新语言重注册，始终只有一份', () => {
    const commands = fakeCommands();
    const dispose = followPetLang(
      () => commands.register({ name: 'pet', description: getPetLang() }),
      'dsh-pet: /pet command',
    );
    assert.deepEqual(commands.live(), [{ name: 'pet', description: 'zh' }]);
    setPetLang('en');
    assert.deepEqual(commands.live(), [{ name: 'pet', description: 'en' }]);
    dispose();
    assert.deepEqual(commands.live(), [], '清理后不应留下注册');
    setPetLang('zh');
    assert.deepEqual(commands.live(), [], '清理后语言再变也不该重新注册');
  });

  test('重注册抛错 → 不把错误抛给语言切换方，只记一条告警，清理照常', () => {
    const warnings: string[] = [];
    setDefaultLogger({ warn: (message) => warnings.push(message) });
    try {
      let calls = 0;
      const dispose = followPetLang(() => {
        calls += 1;
        if (calls > 1) throw new Error('boom');
        return () => {};
      }, 'dsh-pet: /chat command');
      assert.doesNotThrow(() => setPetLang('en'));
      assert.equal(calls, 2);
      assert.equal(warnings.length, 1);
      assert.match(warnings[0] ?? '', /dsh-pet: \/chat command.*boom/);
      assert.doesNotThrow(dispose);
    } finally {
      setDefaultLogger(null);
    }
  });
});

describe('registerLocalizedCommand', () => {
  test('经 ctx.effect 注册，effect 的清理撤掉注册并停止跟随', () => {
    const commands = fakeCommands();
    const disposers: (() => void)[] = [];
    const ctx = {
      commands,
      effect: (run: () => () => void) => {
        disposers.push(run());
      },
    };
    registerLocalizedCommand(ctx, () => ({ name: 'chat', description: getPetLang() }), 'dsh-pet: /chat command');
    setPetLang('en');
    assert.deepEqual(commands.live(), [{ name: 'chat', description: 'en' }]);
    for (const dispose of disposers) dispose();
    assert.deepEqual(commands.live(), []);
  });
});
