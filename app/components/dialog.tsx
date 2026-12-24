import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import React, { cloneElement, useEffect, useRef } from "react";
import { Form, type HTMLFormMethod } from "react-router";

import Button from "~/components/button";
import cn from "~/utils/cn";
import { useLiveData } from "~/utils/live-data";

export interface DialogProps {
  children: React.ReactNode;
  isOpen?: boolean;
  open?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  onOpenChangeComplete?: (isOpen: boolean) => void;
  trigger?: React.ReactElement;
}

function Dialog(props: DialogProps) {
  const { pause, resume } = useLiveData();
  const { isOpen, open, onOpenChange, onOpenChangeComplete, trigger } = props;
  const actualOpen = open ?? isOpen;

  useEffect(() => {
    if (!actualOpen) {
      return;
    }

    pause();
    return () => resume();
  }, [actualOpen, pause, resume]);

  return (
    <BaseAlertDialog.Root
      open={actualOpen}
      onOpenChange={(newOpen) => onOpenChange?.(newOpen)}
      onOpenChangeComplete={(newOpen) => onOpenChangeComplete?.(newOpen)}
    >
      {trigger && <BaseAlertDialog.Trigger render={cloneElement(trigger)} />}
      <DialogOverlay>{props.children}</DialogOverlay>
    </BaseAlertDialog.Root>
  );
}

export interface DialogPanelProps {
  children: React.ReactNode;
  variant?: "normal" | "destructive" | "unactionable";
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  method?: HTMLFormMethod;
  isDisabled?: boolean;
  isPending?: boolean;
}

function Panel(props: DialogPanelProps) {
  const { children, onSubmit, isDisabled, isPending, variant, method = "POST" } = props;
  const closeRef = useRef<HTMLButtonElement>(null);

  return (
    <Form
      method={method ?? "POST"}
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        if (onSubmit) {
          onSubmit(event);
        }

        if (!event.defaultPrevented) {
          closeRef.current?.click();
        }
      }}
    >
      {/* px-1 -mx-1 gives focus rings on inputs/buttons room to render
          without being clipped by overflow-y-auto (which implicitly forces
          overflow-x: auto per CSS spec). */}
      <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1">
        {children}
      </div>
      <div className="mt-5 flex shrink-0 justify-end gap-3">
        {variant === "unactionable" ? (
          <AlertDialog.Close render={<Button>Close</Button>} />
        ) : (
          <>
            <AlertDialog.Close disabled={isPending} render={<Button>Cancel</Button>} />
            <AlertDialog.Close ref={closeRef} className="hidden" aria-hidden tabIndex={-1} />
            <Button
              disabled={isDisabled}
              pending={isPending}
              type="submit"
              variant={variant === "destructive" ? "danger" : "heavy"}
            >
              Confirm
            </Button>
          </>
        )}
      </div>
    </Form>
  );
}

function DialogOverlay({ children }: { children: React.ReactNode }) {
  return (
    <BaseAlertDialog.Portal>
      <BaseAlertDialog.Backdrop
        className={cn(
          "fixed inset-0 z-20 h-screen w-screen",
          "bg-backdrop",
          "transition-opacity duration-100",
        )}
      />
      <div
        className={cn(
          "fixed inset-0 z-20 h-screen w-screen",
          "flex items-center justify-center p-4",
        )}
      >
        {/* The popup is the card every dialog renders into, so callers only
            provide content and can't accidentally end up with a bare overlay. */}
        <BaseAlertDialog.Popup
          className={cn(
            "flex w-full max-w-lg flex-col gap-4 rounded-xl p-4",
            "max-h-[90dvh]",
            "outline-hidden",
            "bg-surface",
            "border border-line",
            "shadow-overlay",
            "transition-all duration-150 ease-out",
            "data-[starting-style]:opacity-0 data-[starting-style]:scale-95",
          )}
        >
          {children}
        </BaseAlertDialog.Popup>
      </div>
    </BaseAlertDialog.Portal>
  );
}

// Dialog Title component
export function DialogTitle({ children, ...props }: React.ComponentPropsWithoutRef<"h2">) {
  return (
    <BaseAlertDialog.Title className={cn("text-lg font-semibold")} {...props}>
      {children}
    </BaseAlertDialog.Title>
  );
}

// Dialog Description component
export function DialogDescription({ children, ...props }: React.ComponentPropsWithoutRef<"p">) {
  return (
    <BaseAlertDialog.Description className={cn("text-muted text-sm")} {...props}>
      {children}
    </BaseAlertDialog.Description>
  );
}

// Dialog Actions container
export function DialogActions({
  children,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  return (
    <div className={cn("mt-5 flex shrink-0 justify-end gap-3", className)} {...props}>
      {children}
    </div>
  );
}

// Dialog Close component
export const DialogClose = BaseAlertDialog.Close;

// Re-export AlertDialog for components that need it
export const AlertDialog = BaseAlertDialog;

export { Panel as DialogPanel };
export { Dialog };
export default Dialog;
