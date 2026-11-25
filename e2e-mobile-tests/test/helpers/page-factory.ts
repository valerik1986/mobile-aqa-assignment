import MainPage from '../pageobjects/main.page';
import PaywallPage from '../pageobjects/paywall.page';
import SplashPage from '../pageobjects/splash.page';

class PageFactory {
  static splash(): SplashPage {
    return new SplashPage();
  }

  static main(): MainPage {
    return new MainPage();
  }

  static paywall(): PaywallPage {
    return new PaywallPage();
  }
}

export const Pages = PageFactory;
