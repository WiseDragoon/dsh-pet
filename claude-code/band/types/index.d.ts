export type PetState = 'idle' | 'thinking' | 'working' | 'result' | 'waiting' | 'success' | 'error' | 'poke';

/**
 * What the pet draws: its state, the line under it, and which frame (`tick`) of which clip. The clip is the
 * state's own, except for a poke, which is one of the click reactions (`poke-0` to `poke-4`).
 */
export type PetView = { state: PetState; task: string | null; tick: number; clip: string };

declare module 'claude-code' {
  interface PluginState {
    'dsh-pet-band': { view: Shaped<PetView>; isHidden: boolean };
  }
}
