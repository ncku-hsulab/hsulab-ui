import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";

/**
 * In-app navigation for shared components (breadcrumbs, tabs, the command palette): the
 * dashboard provides its router here, so a component only needs an href. Without a provider
 * (tests, isolated renders) a link is an ordinary page load.
 */
export type NavigateOptions = {
  /**
   * Toward a parent (‹, a breadcrumb): when the previous history entry is that page, it pops
   * back to it (its scroll position, a back transition) instead of opening it again.
   */
  back?: boolean;
};
export type Navigate = (href: string, options?: NavigateOptions) => void;

const NavigateContext = createContext<Navigate>((href) => window.location.assign(href));

export function NavigateProvider({
  navigate,
  children,
}: {
  navigate: Navigate;
  children: ReactNode;
}) {
  // One function for the provider's life, calling the latest `navigate`: the shell passes a new
  // one on every render, and every link, crumb and page reading it would re-render with it.
  const latest = useRef(navigate);
  useLayoutEffect(() => {
    latest.current = navigate;
  });
  const stable = useCallback<Navigate>((...args) => latest.current(...args), []);
  return <NavigateContext.Provider value={stable}>{children}</NavigateContext.Provider>;
}

export const useNavigate = () => useContext(NavigateContext);

/** A plain left click stays in the app; a new tab, a copied link or a download is the browser's. */
export function isPlainClick(event: MouseEvent<HTMLElement>): boolean {
  return !(
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.defaultPrevented
  );
}

/** An `<a href>` that navigates in the app on a plain click and behaves as a link otherwise. */
export function AppLink({
  href,
  onNavigate,
  back,
  children,
  ...props
}: Omit<React.ComponentProps<"a">, "href"> & {
  href: string;
  /** Instead of the app's router (e.g. a section's own nested-page navigation). */
  onNavigate?: () => void;
  /** A link to a parent page (NavigateOptions.back). */
  back?: boolean;
}) {
  const navigate = useNavigate();
  return (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        props.onClick?.(event);
        if (!isPlainClick(event)) return;
        event.preventDefault();
        if (onNavigate) onNavigate();
        else navigate(href, { back });
      }}
    >
      {children}
    </a>
  );
}
