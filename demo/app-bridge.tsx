/** Stand-in for Shopify's App Bridge: the page title goes to the demo's top bar, as it goes to the admin's. */
import { createContext, useContext, useEffect } from "react";

export const TitleContext = createContext<(title: string) => void>(() => {});

export function TitleBar({ title }: { title?: string }) {
  const setTitle = useContext(TitleContext);
  useEffect(() => setTitle(title ?? ""), [setTitle, title]);
  return null;
}

export const NavMenu = () => null;
