// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useId } from "react";

interface BaseFieldProps {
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

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-semibold text-[#0F2236]"
          >
            {label}
            {required && <span className="text-[#B91C1C] ml-1">*</span>}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            className={`w-full min-h-[42px] px-3.5 py-2 text-base md:text-sm rounded-[10px] bg-white text-[#0F2236] placeholder:text-[#64748B] border transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/40 disabled:bg-[#F1F5F9] disabled:text-[#4A5F75] disabled:cursor-not-allowed ${
              error
                ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/20"
                : "border-[rgba(15,34,54,0.2)] focus:border-[#2A6E94]"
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
          <p className="text-xs font-medium text-[#B91C1C]" role="alert">
            {error}
          </p>
        ) : (
          hint && <p className="text-xs text-[#4A5F75]">{hint}</p>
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
  ({ label, hint, error, required, containerClassName = "", className = "", id, ...rest }, ref) => {
    const autoId = useId();
    const textareaId = id || autoId;

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-sm font-semibold text-[#0F2236]"
          >
            {label}
            {required && <span className="text-[#B91C1C] ml-1">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={Boolean(error)}
          className={`w-full px-3.5 py-2.5 text-base md:text-sm rounded-[10px] bg-white text-[#0F2236] placeholder:text-[#64748B] border transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/40 disabled:bg-[#F1F5F9] disabled:text-[#4A5F75] ${
            error
              ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/20"
              : "border-[rgba(15,34,54,0.2)] focus:border-[#2A6E94]"
          } ${className}`}
          {...rest}
        />
        {error ? (
          <p className="text-xs font-medium text-[#B91C1C]" role="alert">
            {error}
          </p>
        ) : (
          hint && <p className="text-xs text-[#4A5F75]">{hint}</p>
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
  ({ label, hint, error, required, containerClassName = "", className = "", id, children, ...rest }, ref) => {
    const autoId = useId();
    const selectId = id || autoId;

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={selectId}
            className="block text-sm font-semibold text-[#0F2236]"
          >
            {label}
            {required && <span className="text-[#B91C1C] ml-1">*</span>}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          className={`w-full min-h-[42px] px-3.5 py-2 text-base md:text-sm rounded-[10px] bg-white text-[#0F2236] border transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/40 disabled:bg-[#F1F5F9] disabled:text-[#4A5F75] ${
            error
              ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/20"
              : "border-[rgba(15,34,54,0.2)] focus:border-[#2A6E94]"
          } ${className}`}
          {...rest}
        >
          {children}
        </select>
        {error ? (
          <p className="text-xs font-medium text-[#B91C1C]" role="alert">
            {error}
          </p>
        ) : (
          hint && <p className="text-xs text-[#4A5F75]">{hint}</p>
        )}
      </div>
    );
  }
);
Select.displayName = "Select";
