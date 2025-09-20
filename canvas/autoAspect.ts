
import { GoogleGenAI, Modality } from '@google/genai';
import { clampTo2048 } from '../image/normalize';

export async function ensureAspectAUTO(srcB64:string,targetW:number,targetH:number):Promise<string>{
  // 1) Outpaint AI
  try{
    const safeB64 = await clampTo2048(srcB64);
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const resp = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image-preview',
      contents: { parts: [
        { inlineData: { data: safeB64.split(',')[1], mimeType: 'image/png' } },
        { text: `Extend canvas to ${targetW}x${targetH}. Preserve the original region exactly. Fill only new margins with coherent background. Return a single flattened image.` }
      ]},
      config: { responseModalities: [Modality.IMAGE, Modality.TEXT] }
    });
    const p = resp.candidates?.[0]?.content?.parts?.find(x=>x.inlineData);
    if (p?.inlineData?.data) return `data:image/jpeg;base64,${p.inlineData.data}`;
  }catch(e){ console.warn('AI outpainting failed, using fallback.', e); }

  // 2) Fallback: blur‑cover (fotorealistyczny)
  const img = await new Promise<HTMLImageElement>((res,rej)=>{const im=new Image(); im.crossOrigin='anonymous'; im.onload=()=>res(im); im.onerror=rej; im.src=srcB64;});
  const out=document.createElement('canvas'); out.width=targetW; out.height=targetH; const ctx=out.getContext('2d')!;
  const iw=img.width, ih=img.height;
  const cover=Math.max(targetW/iw, targetH/ih)*1.02; const cw=Math.round(iw*cover), ch=Math.round(ih*cover);
  const cx=Math.floor((targetW-cw)/2), cy=Math.floor((targetH-ch)/2);
  const fit=Math.min(targetW/iw, targetH/ih); const dw=Math.round(iw*fit), dh=Math.round(ih*fit);
  const dx=Math.floor((targetW-dw)/2), dy=Math.floor((targetH-dh)/2);
  ctx.filter='blur(28px) saturate(1.05)'; ctx.drawImage(img,cx,cy,cw,ch); ctx.filter='none'; ctx.drawImage(img,dx,dy,dw,dh);
  return out.toDataURL('image/jpeg',0.92);
}
