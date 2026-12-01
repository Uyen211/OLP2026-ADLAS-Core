// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useId } from "react";

export interface BaseFieldProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  containerClassName?: string;
}

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {
  rightElement?: React.ReactNode;
}

const CONTROL_BASE =
  "w-full rounded-[var(--radius-md)] bg-[var(--color-canvas)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] border shadow-[var(--shadow-xs)] transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 disabled:bg-[var(--color-sky-mist)] disabled:text-[var(--ink-muted)] disabled:cursor-not-allowed";

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      error,
      required,
      rightElement,
      containerClassName = "",
      className = "",
      id,
      ...rest
    },
    ref
  ) => {
    const autoId = useId();
    const inputId = id || autoId;
    const msgId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[13px] sm:text-sm font-medium text-[var(--ink-primary)]"
          >
            {label}
            {required && (
              <span className="text-[var(--status-danger)] ml-1" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={msgId}
            className={`${CONTROL_BASE} h-[44px] sm:h-[40px] px-3.5 text-base sm:text-sm ${
              error
                ? "border-[var(--status-danger)]"
                : "border-[var(--border-default)] hover:border-[var(--border-strong)]"
            } ${rightElement ? "pr-11" : ""} ${className}`}
            {...rest}
          />
          {rightElement && (
            <div className="absolute inset-y-0 right-2 flex items-center">
              {rightElement}
            </div>
          )}
        </div>
        {error ? (
          <p id={msgId} className="text-[13px] font-medium text-[var(--status-danger)]" role="alert">
            {error}
          </p>
        ) : (
          hint && (
            <p id={msgId} className="text-xs text-[var(--ink-secondary)]">
              {hint}
            </p>
          )
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    BaseFieldProps {}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    { label, hint, error, required, containerClassName = "", className = "", id, ...rest },
    ref
  ) => {
    const autoId = useId();
    const textareaId = id || autoId;
    const msgId = error ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined;

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-[13px] sm:text-sm font-medium text-[var(--ink-primary)]"
          >
            {label}
            {required && (
              <span className="text-[var(--status-danger)] ml-1" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={msgId}
          className={`${CONTROL_BASE} min-h-[88px] px-3.5 py-2.5 text-base sm:text-sm ${
            error
              ? "border-[var(--status-danger)]"
              : "border-[var(--border-default)] hover:border-[var(--border-strong)]"
          } ${className}`}
          {...rest}
        />
        {error ? (
          <p id={msgId} className="text-[13px] font-medium text-[var(--status-danger)]" role="alert">
            {error}
          </p>
        ) : (
          hint && (
            <p id={msgId} className="text-xs text-[var(--ink-secondary)]">
              {hint}
            </p>
          )
        )}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      hint,
      error,
      required,
      containerClassName = "",
      className = "",
      id,
      children,
      ...rest
    },
    ref
  ) => {
    const autoId = useId();
    const selectId = id || autoId;
    const msgId = error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined;

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={selectId}
            className="block text-[13px] sm:text-sm font-medium text-[var(--ink-primary)]"
          >
            {label}
            {required && (
              <span className="text-[var(--status-danger)] ml-1" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={msgId}
          className={`${CONTROL_BASE} h-[44px] sm:h-[40px] px-3.5 text-base sm:text-sm ${
            error
              ? "border-[var(--status-danger)]"
              : "border-[var(--border-default)] hover:border-[var(--border-strong)]"
          } ${className}`}
          {...rest}
        >
          {children}
        </select>
        {error ? (
          <p id={msgId} className="text-[13px] font-medium text-[var(--status-danger)]" role="alert">
            {error}
          </p>
        ) : (
          hint && (
            <p id={msgId} className="text-xs text-[var(--ink-secondary)]">
              {hint}
            </p>
          )
        )}
      </div>
    );
  }
);
Select.displayName = "Select";
