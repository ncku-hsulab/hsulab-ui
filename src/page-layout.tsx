import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { ListSkeleton } from "./skeleton.js";
import { PageState } from "./loading.js";
import { cn } from "./lib/utils.js";
import { InfoTip } from "./info-tip.js";

export { PageHeader, SectionCrumbs } from "./page-header.js";
export { PageState, LoadError } from "./loading.js";

/** One line and at most one action (docs/UI-PATTERNS.md §1e); detail sits behind an ⓘ. */
export function EmptyState({
  icon,
  title,
  info,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  /** Behind an ⓘ after the line. */
  info?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 grid size-11 place-items-center rounded-full bg-muted text-muted-foreground [&_svg]:size-5">
          {icon}
        </div>
      )}
      <p className="text-[15px] text-muted-foreground">
        {title}
        {info && <InfoTip label="這裡">{info}</InfoTip>}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/**
 * @deprecated Use `PageState` (`./loading`) with a skeleton shaped like the page's body. Kept so
 * apps move over page by page: it now follows the same timing (nothing for a fast load, a
 * placeholder only after 300 ms, held at least 300 ms) and the same §6 error row.
 */
export function DataState({
  status,
  message,
  onRetry,
  rows = 3,
}: {
  status: "loading" | "error";
  message?: string;
  onRetry: () => void;
  rows?: number;
}) {
  return (
    <PageState
      status={status}
      message={message}
      onRetry={onRetry}
      skeleton={<ListSkeleton rows={rows} variant="navigation" />}
    />
  );
}

/** Inline result or error message that stays on the page. */
export function Notice({
  tone = "info",
  children,
  action,
  className,
}: {
  tone?: "info" | "success" | "error" | "warning";
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const content = (
    <>
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </>
  );
  const style = cn(
    "flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm leading-6",
    tone === "info" && "bg-muted text-foreground",
    tone === "success" && "bg-success-soft text-success",
    tone === "warning" && "bg-warning-soft text-warning",
    tone === "error" && "bg-destructive/10 text-destructive",
    className,
  );
  return tone === "error" ? (
    <div role="alert" className={style}>
      {content}
    </div>
  ) : (
    <output className={style}>{content}</output>
  );
}

/**
 * A text action on the nav bar's line (docs/UI-PATTERNS.md §1c): 儲存, 完成, 編輯. A form page
 * puts its submit here (`type="submit"` with `form`), not in a box at the bottom.
 */
export function NavButton({
  children,
  onClick,
  type = "button",
  form,
  busy,
  disabled,
  strong = true,
  tour,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  /** The form's id, for a submit outside the form element. */
  form?: string;
  busy?: boolean;
  disabled?: boolean;
  /** The confirming action (儲存, 完成) is bold; 取消 and 編輯 are not. */
  strong?: boolean;
  /** A `data-tour` anchor for the guided tour. */
  tour?: string;
}) {
  return (
    <button
      type={type}
      form={form}
      onClick={onClick}
      disabled={disabled || busy}
      data-tour={tour}
      className={cn(
        "-mr-2 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[17px] text-link transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:text-muted-foreground/60",
        strong && "font-semibold",
      )}
    >
      {busy && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
      {children}
    </button>
  );
}
