export function destination(pathname: string, member: boolean) {
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/"
  const authPage = path === "/login" || path === "/register"
  if (!member) return authPage ? null : "/login"
  return authPage || path === "/" ? "/dashboard" : null
}
