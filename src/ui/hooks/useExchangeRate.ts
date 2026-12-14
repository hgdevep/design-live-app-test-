import { createContext, useContext } from 'react'
import type { ExchangeRate } from '@/data/entities/ExchangeRate'

export const ExchangeRateContext = createContext<ExchangeRate | null>(null)

export function useExchangeRate() { return useContext(ExchangeRateContext) }
