import { useLocation, useNavigationType } from 'react-router-dom'
import { TEST_STATE } from './testMode'

export function onboardingNextOptions(test: boolean) {
  return {
    replace: test,
    state: { ...(test ? TEST_STATE : {}), onboardingForward: true },
  }
}

export function useOnboardingForward() {
  const { state } = useLocation()
  return useNavigationType() !== 'POP' && state?.onboardingForward === true
}
