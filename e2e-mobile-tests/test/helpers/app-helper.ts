import { appData } from '../data/app-data';
import { adb } from './adb';
import { mobile } from './mobile';

export class AppHelper {
  static appId(): string {
    return process.env.APP_PACKAGE || appData.package;
  }

  static async coldStart(): Promise<void> {
    const appId = this.appId();
    await mobile().terminateApp(appId).catch(() => undefined);
    await mobile().activateApp(appId);
    await browser.waitUntil(
      async () => {
        const current = await mobile().getCurrentPackage().catch(() => '');
        return current === appId;
      },
      {
        timeout: 20000,
        interval: 250,
        timeoutMsg: `Package ${appId} did not reach the foreground`,
      },
    );
  }
}

export async function setAirplane(enabled: boolean): Promise<void> {
  const result = await adb([
    'shell',
    'cmd',
    'connectivity',
    'airplane-mode',
    enabled ? 'enable' : 'disable',
  ]);
  if (result.code !== 0) {
    throw new Error(`Could not ${enabled ? 'enable' : 'disable'} airplane mode: ${result.stderr}`);
  }
}
