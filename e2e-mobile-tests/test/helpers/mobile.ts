export interface MobileDriver {
  getCurrentPackage(): Promise<string>;
  getCurrentActivity(): Promise<string>;
  terminateApp(appId: string): Promise<unknown>;
  activateApp(appId: string): Promise<unknown>;
  back(): Promise<void>;
  getLogs(type: 'logcat'): Promise<Array<{ level: string; message: string }>>;
}

export function mobile(): MobileDriver {
  return driver as unknown as MobileDriver;
}
