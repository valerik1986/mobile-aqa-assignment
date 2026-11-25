/**
 * Launch timing from the system log, not from the test's clock. ActivityTaskManager writes, for each activity:
 *   11-25 19:14:16.249 … ActivityTaskManager: Displayed com.zipo.interviewproject/.SplashActivity for user 0: +2s666ms
 * "+2s666ms" is launch → first frame of that activity. A test-side stopwatch would also count Appium's
 * terminateApp / activateApp round trips (seconds, and they vary), which made the first version of TC-SPL-002 flaky.
 */
export interface LaunchTiming {
  /** Launch intent → first frame of the splash. */
  splashLaunchMs: number;
  /** First frame of the splash → first frame of Main: how long the splash is on screen. */
  splashOnScreenMs: number;
  /** Launch intent → first frame of Main: what the user waits. */
  launchToMainMs: number;
}

/** "+2s666ms" → 2666, "+357ms" → 357, "+1m2s3ms" → 62003. */
export function parseDisplayedDuration(value: string): number | null {
  const match = /^\+?(?:(\d+)m(?!s))?(?:(\d+)s)?(?:(\d+)ms)?$/.exec(value.trim());
  if (!match || !match[0].replace('+', '')) return null;
  const [, minutes = '0', seconds = '0', millis = '0'] = match;
  return Number(minutes) * 60000 + Number(seconds) * 1000 + Number(millis);
}

/** "11-25 19:14:16.249" (logcat time) → milliseconds since the start of that day. */
function timeOfDayMs(line: string): number | null {
  const match = /^\d\d-\d\d (\d\d):(\d\d):(\d\d)\.(\d{3})/.exec(line.trim());
  if (!match) return null;
  const [, h, m, s, ms] = match.map(Number) as number[];
  return ((h! * 60 + m!) * 60 + s!) * 1000 + ms!;
}

function displayed(logcat: string, component: string): { at: number; duration: number } | null {
  const lines = logcat.split('\n').filter((line) => line.includes(`Displayed ${component}`));
  const line = lines[lines.length - 1];
  if (!line) return null;
  const at = timeOfDayMs(line);
  const duration = parseDisplayedDuration(/: (\+[\dms]+)\s*$/.exec(line.trim())?.[1] ?? '');
  return at === null || duration === null ? null : { at, duration };
}

/** Timing of the last cold start in `logcat`, or null when either "Displayed" line is missing. */
export function launchTiming(logcat: string, packageName: string, splash: string, main: string): LaunchTiming | null {
  const splashLine = displayed(logcat, `${packageName}/${splash}`);
  const mainLine = displayed(logcat, `${packageName}/${main}`);
  if (!splashLine || !mainLine || mainLine.at < splashLine.at) return null;
  const splashOnScreenMs = mainLine.at - splashLine.at;
  return {
    splashLaunchMs: splashLine.duration,
    splashOnScreenMs,
    launchToMainMs: splashLine.duration + splashOnScreenMs,
  };
}
