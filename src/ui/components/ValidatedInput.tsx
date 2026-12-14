import type { InputHTMLAttributes } from 'react'
import { AlertCircle, CheckCircle } from 'reicon-react'
import { Input } from '@/ui/components/Input'

type ValidatedInputProps = InputHTMLAttributes<HTMLInputElement> & {
  valid: boolean
  touched: boolean
  error: string
}

export function ValidatedInput({ valid, touched, error, className = '', ...props }: ValidatedInputProps) {
  const invalid = touched && !valid
  return (
    <>
      <span className="relative block">
        <Input {...props} aria-invalid={invalid} className={`pr-14 ${invalid ? 'border-red-500 focus:border-red-500 focus:ring-red-200' : touched && valid ? 'border-green-600 focus:border-green-600 focus:ring-green-200' : ''} ${className}`} />
        {invalid && <AlertCircle size={22} weight="Filled" color="#dc2626" aria-hidden className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2" />}
        {!invalid && touched && valid && <CheckCircle size={22} weight="Filled" color="#16a34a" aria-hidden className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2" />}
      </span>
      {invalid && <p className="mt-2 text-sm font-semibold text-red-600" role="alert">{error}</p>}
    </>
  )
}
