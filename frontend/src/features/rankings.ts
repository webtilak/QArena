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
