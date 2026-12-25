import { Frame, Navigation, AppProvider } from "@shopify/polaris";
import {
  AlertBubbleIcon,
  ChartVerticalFilledIcon,
  ChatIcon,
  CreditCardIcon,
  DeliveryIcon,
  HomeIcon,
  ImportIcon,
  OrderIcon,
  SettingsIcon,
} from "@shopify/polaris-icons";
import polarisTranslations from "@shopify/polaris/locales/en.json";
import { forwardRef, useCallback, useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useNavigation, useRevalidator } from "react-router";
import type { LinkLikeComponent, LinkLikeComponentProps } from "@shopify/polaris/build/ts/src/utilities/link";

import { TitleContext } from "./app-bridge";
import { reset } from "./store";

const PAGES = [
  { url: "/app", label: "Dashboard", icon: HomeIcon, exactMatch: true },
  { url: "/app/reports", label: "Reports", icon: ChartVerticalFilledIcon },
  { url: "/app/purchase-orders", label: "Purchase orders", icon: OrderIcon },
  { url: "/app/suppliers", label: "Suppliers", icon: DeliveryIcon },
  { url: "/app/alerts", label: "Alerts", icon: AlertBubbleIcon },
  { url: "/app/settings", label: "Settings", icon: SettingsIcon },
  { url: "/app/ai-assistants", label: "AI assistants", icon: ChatIcon },
  { url: "/app/import", label: "Import Stocky", icon: ImportIcon },
  { url: "/app/billing", label: "Billing", icon: CreditCardIcon },
];

const PolarisLink = forwardRef<HTMLAnchorElement, LinkLikeComponentProps>(({ url, external, ...props }, ref) =>
  external || /^(https?:|mailto:)/.test(url) ? (
    // eslint-disable-next-line jsx-a11y/anchor-has-content -- the content is in props.children
    <a {...props} href={url} ref={ref} rel="noreferrer" />
  ) : (
    <Link {...props} to={url} ref={ref} />
  ),
) as LinkLikeComponent;
PolarisLink.displayName = "PolarisLink";

export function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const [menuOpen, setMenuOpen] = useState(false);
  const [title, setTitle] = useState("");

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    document.title = title ? `${title} | Forelark live demo` : "Forelark live demo";
  }, [title]);

  const startOver = useCallback(async () => {
    reset();
    await navigate("/app");
    await revalidator.revalidate();
  }, [navigate, revalidator]);

  const topBar = (
    <header className="demo-bar">
      <button type="button" className="demo-menu" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <a className="demo-brand" href="../" aria-label="Forelark home">
        <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
          <rect width="32" height="32" rx="7" fill="#f3efe4" />
          <path d="M9 21h3v-7H9zM14.5 21h3V8h-3zM20 21h3v-10h-3z" fill="#0f5c43" />
        </svg>
        <span>Forelark</span>
      </a>
      <p className="demo-note">
        <b>Live demo.</b> <span>The real app on an invented store. Changes stay in this browser.</span>
      </p>
      <button type="button" className="demo-action" onClick={startOver}>
        Start over
      </button>
      <a className="demo-action solid" href="../#pricing">
        Plans
      </a>
    </header>
  );

  return (
    <TitleContext.Provider value={setTitle}>
      <Frame
        topBar={topBar}
        showMobileNavigation={menuOpen}
        onNavigationDismiss={() => setMenuOpen(false)}
        skipToContentTarget={undefined}
        navigation={
          <Navigation location={location.pathname}>
            <Navigation.Section title="Northfold Outdoor (sample store)" items={PAGES} />
          </Navigation>
        }
      >
        <div className={navigation.state === "loading" ? "demo-page is-loading" : "demo-page"}>
          {title && <h1 className="demo-title">{title}</h1>}
          <Outlet />
        </div>
      </Frame>
    </TitleContext.Provider>
  );
}

export function Root() {
  return (
    <AppProvider linkComponent={PolarisLink} i18n={polarisTranslations}>
      <Shell />
    </AppProvider>
  );
}

export function NotFound() {
  return (
    <div className="demo-missing">
      <p>That page isn&apos;t in the demo.</p>
      <Link to="/app">Back to the dashboard</Link>
    </div>
  );
}
