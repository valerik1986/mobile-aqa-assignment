import { $$ } from '@wdio/globals';

const TEXT_SELECTORS = [
  'android=new UiSelector().className("android.widget.TextView")',
  'android=new UiSelector().className("android.widget.Button")',
];

async function textsFrom(selector: string): Promise<string[]> {
  const elements = await $$(selector);
  const values: string[] = [];
  const total = await elements.length;
  const cap = Math.min(total, 30);
  for (let index = 0; index < cap; index += 1) {
    const text = (await elements[index]?.getText().catch(() => ''))?.trim() ?? '';
    if (text) values.push(text);
  }
  return values;
}

export async function visibleTexts(): Promise<string[]> {
  const collected: string[] = [];
  for (const selector of TEXT_SELECTORS) {
    try {
      collected.push(...(await textsFrom(selector)));
    } catch {
      // A missing class is an empty screen, not a crash.
    }
  }
  return [...new Set(collected)];
}
