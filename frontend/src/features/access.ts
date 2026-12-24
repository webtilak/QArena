export function destination(pathname: string, member: boolean) {
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/"
  const authPage = path === "/login" || path === "/register" || path === "/forgot-password"
  if (member) return authPage || path === "/" ? "/dashboard" : null
  return path === "/" || authPage ? null : "/login"
}
