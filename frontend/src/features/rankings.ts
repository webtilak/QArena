export type Row = { handle: string; points: number; bugs: number; place: number }
export type Board = { alias: string | null; rows: Row[] }
export const validAlias = (s: string) => /^[a-zA-Z0-9_]{3,20}$/.test(s)
export function visible(board: Board, search: string, page: number) {
  const matches = board.rows.filter(r => r.handle.toLowerCase().includes(search.toLowerCase().trim()))
  const pages = Math.max(1, Math.ceil(matches.length/10))
  const current = Math.min(pages, Math.max(1, page))
  return {
    mine: board.rows.find(r=>r.handle === board.alias),
    top: board.rows.filter(r=>r.place>=1 && r.place<=3),
    matched: matches.length,
    rows: matches.slice((current-1)*10,current*10),
    pages, current,
  }
}

export type BoardPage = Board & {
  top: Row[]
  topCount: number
  total: number
  matched: number
  current: number
  pages: number
  mine: Row | null
}

function isRow(value: unknown): value is Row {
  if (!value || typeof value !== "object") return false
  const row = value as Partial<Row>
  return typeof row.handle === "string" && validAlias(row.handle) &&
    [row.points,row.bugs,row.place].every(n => typeof n === "number" && Number.isSafeInteger(n) && n > 0)
}

export function isBoardPage(value: unknown): value is BoardPage {
  if (!value || typeof value !== "object") return false
  const page = value as BoardPage
  return (page.alias === null || (typeof page.alias === "string" && validAlias(page.alias))) &&
    (page.mine === null || (isRow(page.mine) && page.mine.handle === page.alias)) &&
    [page.total,page.matched,page.pages,page.current,page.topCount].every(n => Number.isSafeInteger(n) && n >= 0) &&
    page.matched <= page.total && page.topCount <= page.total &&
    page.pages === Math.max(1,Math.ceil(page.matched/10)) && page.current >= 1 && page.current <= page.pages &&
    Array.isArray(page.rows) && page.rows.length === Math.min(10,page.matched-(page.current-1)*10) &&
    page.rows.every(isRow) && Array.isArray(page.top) && page.top.length === Math.min(12,page.topCount) &&
    page.top.every(row => isRow(row) && row.place <= 3)
}
