import { useId, type ComponentProps, type ReactNode } from "react";

import { controlClass } from "~/components/field";
import cn from "~/utils/cn";

export interface TextareaProps extends Omit<ComponentProps<"textarea">, "onChange" | "className"> {
  label: string;
  description?: ReactNode;
  onChange?: (value: string) => void;
  className?: string;
}

export default function Textarea({
  label,
  description,
  onChange,
  className,
  id,
  name,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      <label className="text-fg text-sm font-medium" htmlFor={inputId}>
        {label}
      </label>
      <textarea
        {...props}
        className={cn(controlClass, "h-auto min-h-24 resize-y px-2.5 py-2")}
        id={inputId}
        name={name}
        onChange={onChange ? (event) => onChange(event.currentTarget.value) : undefined}
      />
      {description ? <p className="text-muted text-xs">{description}</p> : null}
    </div>
  );
}
