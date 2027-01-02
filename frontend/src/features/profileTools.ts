export const levels = [
  { xp: 0, title: "QA Explorer" },
  { xp: 100, title: "Bug Hunter" },
  { xp: 250, title: "Test Analyst" },
  { xp: 500, title: "Quality Champion" },
  { xp: 950, title: "Arena Master" },
]

export function levelFor(xp: number) {
  const index = Math.max(0,levels.filter(l => xp >= l.xp).length - 1)
  const current = levels[index]!
  const next = levels[index+1]
  return { number:index+1, title:current.title, next,
    progress: next ? Math.max(0,100*(xp-current.xp)/(next.xp-current.xp)) : 100 }
}

export function cleanLink(value: string, kind: "github" | "linkedin") {
  const v = value.trim()
  if (!v) return ""
  const pattern = kind === "github" ? /^https:\/\/(?:www\.)?github\.com\/([a-z0-9-]{1,39})\/?$/i
    : /^https:\/\/(?:www\.)?linkedin\.com\/in\/([a-z0-9_-]{1,100})\/?$/i
  const match = pattern.exec(v)
  if (!match) throw new Error(kind === "github" ? "Enter a GitHub profile URL like https://github.com/username. Remove any repository name." : "Use https://www.linkedin.com/in/username")
  return (kind==="github" ? "https://github.com/" : "https://www.linkedin.com/in/") + match[1]
}

export function validateFile(type: string, size: number) {
  if (!["image/jpeg","image/png","image/webp"].includes(type) || size>5*1024*1024 || size<=0)
    throw new Error("Choose a JPG, PNG or WebP photo up to 5 MB.")
}

export async function thumbnail(file: File, signal?: AbortSignal) {
  validateFile(file.type,file.size)
  const image = await createImageBitmap(file)
  try {
    signal?.throwIfAborted()
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 192
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("Cannot prepare this image.")
    const side = Math.min(image.width,image.height)
    ctx.fillStyle = "#18181b"
    ctx.fillRect(0,0,192,192)
    ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,192,192)
    const url = canvas.toDataURL("image/jpeg",0.82)
    if (url.length > 100000 || !url.startsWith("data:image/jpeg;base64,")) throw new Error("Choose a simpler photo.")
    return url
  } finally { image.close() }
}
