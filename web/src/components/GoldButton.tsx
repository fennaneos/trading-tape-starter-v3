import React from "react";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
};

const SIZES: Record<Required<Props>["size"], string> = {
  sm: "py-6 px-10 text-sm",
  md: "py-8 px-14 text-base",
  lg: "py-10 px-18 text-base",
};

export default function GoldButton({
  variant = "solid",
  size = "md",
  fullWidth,
  loading,
  leftIcon,
  rightIcon,
  children,
  className,
  disabled,
  ...rest
}: Props) {
  const base =
    "gb-btn " +
    (variant === "solid"
      ? "gb-solid"
      : variant === "outline"
      ? "gb-outline"
      : "gb-ghost");

  const width = fullWidth ? "gb-full" : "";
  const sz = SIZES[size];

  return (
    <button
      className={`${base} ${width} ${sz} ${className || ""}`}
      disabled={disabled || loading}
      {...rest}
    >
      {leftIcon && <span className="gb-ico">{leftIcon}</span>}
      <span>{loading ? "Loading…" : children}</span>
      {rightIcon && <span className="gb-ico">{rightIcon}</span>}
    </button>
  );
}
