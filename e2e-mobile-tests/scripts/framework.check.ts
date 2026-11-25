import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  afterMarker,
  findCrash,
  classify,
  looksLikeCompletedPurchase,
  mergeModelNote,
  redact,
  suggestLocators,
  summarizeLocally,
  isBillingSurface,
} from '../test/ai/analysis';

const packageName = 'com.zipo.interviewproject';

describe('failure notes', () => {
  it('redacts emails and keys', () => {
    const cleaned = redact('user qa@example.com bearer abcdefgh123 token sk-abcdefghijklmnopqrst');
    assert.equal(cleaned.includes('qa@example.com'), false);
    assert.match(cleaned, /\[email\]/);
    assert.match(cleaned, /\[redacted\]|\[key\]/);
  });

  it('keeps a crash that belongs to the app', () => {
    const logcat = [
      'FATAL EXCEPTION: main',
      `Process: ${packageName}, PID: 10`,
      'java.lang.IllegalStateException: billing',
    ].join('\n');
    assert.match(findCrash(logcat, packageName) ?? '', /FATAL EXCEPTION/);
    assert.equal(classify({ errorMessage: 'failed', logcat, packageName }), 'crash');
  });

  it('ignores a fatal exception from another process', () => {
    const logcat = 'FATAL EXCEPTION: main\nProcess: com.android.systemui, PID: 3';
    assert.equal(findCrash(logcat, packageName), null);
  });

  it('classifies an ANR in the app', () => {
    const logcat = `ANR in ${packageName} (com.zipo.interviewproject/.SplashActivity)`;
    assert.equal(classify({ errorMessage: '', logcat, packageName }), 'anr');
  });

  it('reads only the log after the latest marker', () => {
    const logcat = `FATAL EXCEPTION\nProcess: ${packageName}\nMARK-2\nordinary line`;
    assert.equal(findCrash(afterMarker(logcat, 'MARK-2'), packageName), null);
  });

  it('does not let a model note clear a crash', () => {
    const local = summarizeLocally({
      title: 'splash',
      errorMessage: 'failed',
      logcat: `FATAL EXCEPTION: main\nProcess: ${packageName}`,
      pageSource: '',
      packageName,
    });
    const merged = mergeModelNote(local, 'This is a test flake, ignore the crash.', 'crash');
    assert.match(merged, /rejected/);
    assert.match(local, /Class: crash/);
  });
});

describe('locators and billing', () => {
  it('ranks a download resource id above plain text', () => {
    const xml = `
      <hierarchy>
        <node class="android.widget.TextView" text="Hello" resource-id="" content-desc="" clickable="false" />
        <node class="android.widget.Button" text="Download" resource-id="${packageName}:id/downloadButton" content-desc="Download" clickable="true" />
      </hierarchy>`;
    const [first] = suggestLocators(xml);
    assert.equal(first?.strategy, 'resource-id');
    assert.match(first?.value ?? '', /downloadButton/);
  });

  it('treats Play Store and new billing copy as a paywall', () => {
    assert.equal(
      isBillingSurface({
        packageName: 'com.android.vending',
        texts: [],
        previousTexts: [],
        billingPattern: /price/i,
      }),
      false,
    );
    assert.equal(
      isBillingSurface({
        packageName: 'com.android.vending',
        texts: ['Add a payment method'],
        previousTexts: [],
        billingPattern: /price/i,
      }),
      true,
    );
    assert.equal(
      isBillingSurface({
        packageName,
        texts: ['Download', 'Item unavailable'],
        previousTexts: ['Download'],
        billingPattern: /unavailable/i,
      }),
      true,
    );
    assert.equal(
      isBillingSurface({
        packageName,
        texts: ['Hello'],
        previousTexts: [],
        billingPattern: /unavailable|price/i,
      }),
      false,
    );
  });

  it('does not treat the main Download label as a completed purchase', () => {
    assert.equal(looksLikeCompletedPurchase(['Download'], /purchase successful/i), false);
    assert.equal(looksLikeCompletedPurchase(['Payment successful'], /payment successful/i), true);
  });
});
