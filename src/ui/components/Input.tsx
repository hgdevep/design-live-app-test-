import type { InputHTMLAttributes } from 'react'

type InputProps = InputHTMLAttributes<HTMLInputElement>

export function Input({ className = '', ...props }: InputProps) {
  return (
    <input
      className={`box-border w-full max-w-full rounded-xl border border-border bg-paper px-5 py-4 text-base text-ink outline-none transition placeholder:text-muted/70 focus:border-ink focus:ring-2 focus:ring-acid-green ${className}`}
      {...props}
    />
  )
}
