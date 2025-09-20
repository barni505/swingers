
export const clampTo2048 = async (b64:string): Promise<string> => {
  const img = await new Promise<HTMLImageElement>((res,rej)=>{const im=new Image(); im.crossOrigin='anonymous'; im.onload=()=>res(im); im.onerror=rej; im.src=b64;});
  const max=2048, scale=Math.min(1, max/Math.max(img.width,img.height));
  const w=Math.round(img.width*scale), h=Math.round(img.height*scale);
  const c=document.createElement('canvas'); c.width=w; c.height=h; c.getContext('2d')!.drawImage(img,0,0,w,h);
  return c.toDataURL('image/png');
};
