import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { GetExchangeRate } from '@/data/useCases/GetExchangeRate'
import { ExchangeRateContext } from '@/ui/hooks/useExchangeRate'

export function ExchangeRateProvider({ useCase, children }: { useCase: GetExchangeRate; children: ReactNode }) {
  const [rate, setRate] = useState(() => useCase.getCached())
  useEffect(() => {
    let mounted = true
    const refresh = () => {
      void useCase.execute().then((latest) => { if (mounted) setRate(latest) })
    }
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', refresh)
    return () => {
      mounted = false
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', refresh)
    }
  }, [useCase])
  return <ExchangeRateContext.Provider value={rate}>{children}</ExchangeRateContext.Provider>
}
