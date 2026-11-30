const authPages = ['/login', '/register', '/forgot-password'] as const

export function returnPath(value: string | string[] | null | undefined): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '/'
  const pathname = value.split(/[?#]/, 1)[0]
  if (pathname.includes('\\') || /\s/u.test(pathname)) return '/'
  const url = new URL(value, 'https://local.invalid')
  if (url.origin !== 'https://local.invalid' || url.pathname.startsWith('//')) return '/'
  if (authPages.some(page => url.pathname === page || url.pathname.startsWith(page + '/'))) return '/'
  return url.pathname + url.search + url.hash
}

export function authLink(page: typeof authPages[number], target: string) {
  const path = returnPath(target)
  return path === '/' ? page : page + '?callbackUrl=' + encodeURIComponent(path)
}
