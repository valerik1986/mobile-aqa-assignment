export function safeName(value: string): string;
export function casesFrom(xml: string): Array<{ name: string; suite: string; time: number; status: 'passed' | 'failed' | 'skipped'; message: string }>;
