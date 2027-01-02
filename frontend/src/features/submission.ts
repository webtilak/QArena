export const modules=["Input validation","Business logic","Navigation","Data persistence","Calculation","Other"]
export const devices=["Desktop","Mobile","Tablet"]
export function browserName(agent:string) {
  const match=agent.match(/(EdgA?|EdgiOS|Firefox|FxiOS|OPR|CriOS)\/(\d+)/i)
    ??agent.match(/(Chrome|Version)\/(\d+)/)
  if(!match)return "Other"
  return (match[1]==="Version"?"Safari":match[1])+" "+match[2]
}
export type Receipt={ticket:number;outcome:"Accepted"|"Rejected"|"Duplicate";feedback:string}
export type Attempt=Receipt & {created_at:string;challenge_id:string;report_id:string|null;has_image:boolean;details:Record<string,string>}
export function impact(severity:string){
  switch(severity){
    case "Critical":return "Use for a blocker with no workaround, or serious data loss."
    case "High":return "A major task gives the wrong result or fails."
    case "Medium":return "The task is affected but a workaround exists."
    case "Low":return "Minor visual or wording issue with little functional impact."
    default:return "Choose severity for impact and priority for urgency."
  }
}
// Rasterise locally. Only the new JPEG is sent, without the original filename or EXIF.
function uploadError(message:string){
  const error=new Error(message)
  error.name="UploadError"
  return error
}
export async function screenshot(file:File, signal:AbortSignal){
  signal.throwIfAborted()
  if(!["image/png","image/jpeg","image/webp"].includes(file.type))
    throw uploadError("Unsupported file type. Choose a PNG, JPEG or WebP.")
  if(file.size>5*1024*1024)throw uploadError("This image exceeds 5 MB. Crop it or choose a smaller file.")
  if(!file.size)throw uploadError("This file is empty. Choose another image.")
  const image=new Image()
  const url=URL.createObjectURL(file)
  // Release the local file even when the browser never settles decode().
  function cancel(){
    image.removeAttribute("src")
    URL.revokeObjectURL(url)
  }
  signal.addEventListener("abort",cancel,{once:true})
  try{
    image.src=url
    try{await image.decode()}catch{throw uploadError("This image could not be decoded. Export a new copy and try again.")}
    signal.throwIfAborted()
    if(image.naturalWidth*image.naturalHeight>24000000)throw uploadError("This image exceeds 24 megapixels. Crop it before attaching.")
    const canvas=document.createElement("canvas")
    const ctx=canvas.getContext("2d")
    if(!ctx)throw Error("Preview unavailable.")
    for(const edge of [1600,1200,900,640]){
      const scale=Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight))
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
      ctx.fillStyle="white"
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(image,0,0,canvas.width,canvas.height)
      const data=canvas.toDataURL("image/jpeg",.8)
      if(data.startsWith("data:image/jpeg;base64,")&&data.length<=400023)return data.slice(23)
    }
    throw uploadError("This image could not be compressed enough. Crop it to the relevant area.")
  }finally{
    signal.removeEventListener("abort",cancel)
    if(!signal.aborted)URL.revokeObjectURL(url)
  }
}
