import { CrashWatcher } from './crash-watcher';

type TestFn = (this: Mocha.Context) => Promise<unknown>;

/**
 * Runs a test body and then checks logcat: a crash or ANR of the app since the test started fails the test,
 * even if every check passed. When a step fails and the app crashed, the error leads with the crash, so the
 * report says "the app crashed" instead of "element not displayed".
 */
export async function runGuarded(context: Mocha.Context, fn: TestFn): Promise<void> {
  try {
    await fn.call(context);
  } catch (error) {
    const signal = await CrashWatcher.inspect().catch(() => null);
    if (!signal) throw error;
    const step = error instanceof Error ? error.message : String(error);
    throw new Error(`${signal.message}\n\nThe step that failed after it:\n  ${step.split('\n').join('\n  ')}`);
  }
  await CrashWatcher.assertNoCrash();
}

/**
 * Drop-in `it` for specs, guarded by runGuarded().
 *
 * Why a wrapper and not a hook: a failing Mocha afterEach skips the rest of the suite, and a WDIO afterTest
 * hook cannot change the result. scripts/framework.check.ts checks that every spec imports this `it`.
 *
 * A title without a function stays a pending test, as with Mocha's `it`.
 */
export function it(title: string, fn?: TestFn): Mocha.Test {
  if (!fn) return globalThis.it(title);
  return globalThis.it(title, async function guarded(this: Mocha.Context) {
    await runGuarded(this, fn);
  });
}
