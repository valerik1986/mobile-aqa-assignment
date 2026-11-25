import MainPage from '../pageobjects/main.page';
import PaywallPage from '../pageobjects/paywall.page';
import SplashPage from '../pageobjects/splash.page';

class PageFactory {
  static get splashPage() {
    return new SplashPage();
  }

  static get mainPage() {
    return new MainPage();
  }

  static get paywallPage() {
    return new PaywallPage();
  }
}

export const Pages = PageFactory;
