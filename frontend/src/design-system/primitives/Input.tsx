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
  "w-full rounded-[var(--radius-sm)] bg-[var(--color-paper-white)] text-[var(--color-ink)] placeholder:text-[var(--color-muted-ink)] border transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 disabled:bg-[var(--color-warm-sand)] disabled:text-[var(--color-muted-ink)] disabled:cursor-not-allowed";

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
            className="block text-sm font-semibold text-[var(--color-ink)]"
          >
            {label}
            {required && (
              <span className="text-[var(--color-danger)] ml-1" aria-hidden="true">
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
            className={`${CONTROL_BASE} h-[44px] px-3 text-base ${
              error
                ? "border-[var(--color-danger)]"
                : "border-[var(--color-border-control)]"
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
          <p id={msgId} className="text-xs font-medium text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : (
          hint && (
            <p id={msgId} className="text-xs text-[var(--color-muted-ink)]">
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
            className="block text-sm font-semibold text-[var(--color-ink)]"
          >
            {label}
            {required && (
              <span className="text-[var(--color-danger)] ml-1" aria-hidden="true">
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
          className={`${CONTROL_BASE} min-h-[88px] px-3 py-2.5 text-base ${
            error
              ? "border-[var(--color-danger)]"
              : "border-[var(--color-border-control)]"
          } ${className}`}
          {...rest}
        />
        {error ? (
          <p id={msgId} className="text-xs font-medium text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : (
          hint && (
            <p id={msgId} className="text-xs text-[var(--color-muted-ink)]">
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
            className="block text-sm font-semibold text-[var(--color-ink)]"
          >
            {label}
            {required && (
              <span className="text-[var(--color-danger)] ml-1" aria-hidden="true">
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
          className={`${CONTROL_BASE} h-[44px] px-3 text-base ${
            error
              ? "border-[var(--color-danger)]"
              : "border-[var(--color-border-control)]"
          } ${className}`}
          {...rest}
        >
          {children}
        </select>
        {error ? (
          <p id={msgId} className="text-xs font-medium text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : (
          hint && (
            <p id={msgId} className="text-xs text-[var(--color-muted-ink)]">
              {hint}
            </p>
          )
        )}
      </div>
    );
  }
);
Select.displayName = "Select";
