import { forwardRef, useEffect, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { AppProvider as PolarisAppProvider } from "@shopify/polaris";
import polarisTranslations from "@shopify/polaris/locales/en.json";
// Polaris doesn't export these types from its main entry point.
import type {
  LinkLikeComponent,
  LinkLikeComponentProps,
} from "@shopify/polaris/build/ts/src/utilities/link";

const APP_BRIDGE_URL = "https://cdn.shopify.com/shopifycloud/app-bridge.js";

/** Lets Polaris links (Button url, Link url) navigate inside the app without a full reload. */
const PolarisLink = forwardRef<HTMLAnchorElement, LinkLikeComponentProps>(
  ({ url, ...props }, ref) => <Link {...props} to={url} ref={ref} />,
) as LinkLikeComponent;
PolarisLink.displayName = "PolarisLink";

/**
 * Sets up the embedded admin pages: loads App Bridge with the app's API key,
 * follows App Bridge navigation (the NavMenu links), and wraps the page in
 * Polaris' provider. Shopify's React Router AppProvider loads Polaris web
 * components instead, while Forelark's pages use Polaris React.
 */
export function AdminAppProvider({ apiKey, children }: { apiKey: string; children: ReactNode }) {
  const navigate = useNavigate();

  useEffect(() => {
    const handleNavigate = (event: Event) => {
      const href = (event.target as HTMLElement | null)?.getAttribute("href");
      if (href) navigate(href);
    };
    document.addEventListener("shopify:navigate", handleNavigate);
    return () => document.removeEventListener("shopify:navigate", handleNavigate);
  }, [navigate]);

  return (
    <>
      <script src={APP_BRIDGE_URL} data-api-key={apiKey} />
      <PolarisAppProvider linkComponent={PolarisLink} i18n={polarisTranslations}>
        {children}
      </PolarisAppProvider>
    </>
  );
}
