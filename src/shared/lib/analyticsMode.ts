// Dynamic lookup honors the running server's environment, including Docker deployments.
export function analyticsTestMode() {
  const env = process.env
  return (env.NEXT_PUBLIC_ANALYTICS_TEST_MODE ?? process.env.NEXT_PUBLIC_ANALYTICS_TEST_MODE) === 'true'
}
