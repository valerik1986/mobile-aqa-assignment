export const appData = {
  package: 'com.zipo.interviewproject',
  splashActivity: 'com.zipo.interviewproject.SplashActivity',
  downloadPattern: /download/i,
  billingPattern:
    /price|subscribe|subscription|billing|purchase|premium|restore|unavailable|couldn.?t|could not|try again|sign in|payment|free trial|\/month|\/year|\$|€|£|\berror\b/i,
  purchaseSuccessPattern:
    /thank you for|purchase successful|payment successful|you now have access|you(?:'|’)re all set/i,
  offlinePattern: /offline|no internet|no connection|network unavailable|check your connection/i,
};
