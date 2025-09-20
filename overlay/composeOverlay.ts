// Safe overlay composer v2: mask sanitize to stop hair/logo ghosts
export type Img = HTMLImageElement | HTMLCanvasElement;
type Mode = 'smart' | 'force';
type Options = {
  enabled: boolean;
  mode: Mode;
  generated: Img;
  base: Img;
  baseMask: Img; // white = overlay allowed, black = protect generated
  opts?: { w?: number; h?: number; quality?: number; feather?: number; upperCoverage?: number; shrinkPx?: number };
};

const toCtx = (src: CanvasImageSource, w: number, h: number) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = true;
  x.drawImage(src, 0, 0, w, h);
  return x;
};
const getImageData = (src: CanvasImageSource, w: number, h: number) => toCtx(src, w, h).getImageData(0,0,w,h);

const binarize = (img: ImageData, thr=220) => {
  const {data, width:w, height:h} = img;
  const out = new Uint8Array(w*h);
  for (let p=0, i=0; i<data.length; i+=4, p++) {
    const L = (data[i] + data[i+1] + data[i+2]) / 3;
    out[p] = (L >= thr && data[i+3] >= 220) ? 1 : 0;
  }
  return out;
};

const areaPct = (bin: Uint8Array) => {
  let a = 0; for (let i=0;i<bin.length;i++) if (bin[i]) a++;
  return (a / bin.length) * 100;
};

const touchesEdges = (bin: Uint8Array, w: number, h: number) => {
  for (let x=0;x<w;x++) { if (bin[x] || bin[(h-1)*w + x]) return true; }
  for (let y=0;y<h;y++) { if (bin[y*w] || bin[y*w + (w-1)]) return true; }
  return false;
};

// Remove tiny components and hair-like strings
function cleanSmall(bin: Uint8Array, w:number, h:number, minPct=0.05): Uint8Array {
  const N = w*h;
  const minArea = Math.max(8, Math.floor(N * (minPct/100))); // pixels
  const out = new Uint8Array(bin.length);
  const seen = new Uint8Array(bin.length);
  const stack:number[] = [];
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  for (let i=0;i<N;i++){
    if (!bin[i] || seen[i]) continue;
    // flood fill
    let area=0; stack.length=0; stack.push(i); const comp:number[]=[];
    while (stack.length){
      const p = stack.pop()!; if (seen[p]) continue; seen[p]=1; if (!bin[p]) continue;
      comp.push(p); area++;
      const y = Math.floor(p / w), x = p - y*w;
      for (const [dx,dy] of dirs){
        const nx=x+dx, ny=y+dy;
        if (nx>=0 && nx<w && ny>=0 && ny<h){ const np = ny*w+nx; if (!seen[np]) stack.push(np); }
      }
    }
    if (area >= minArea){ for (const p of comp) out[p]=1; }
  }
  return out;
}

// Binary erosion r times
function erode(bin: Uint8Array, w:number, h:number, r:number): Uint8Array {
  let cur = bin;
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  for (let t=0;t<r;t++){
    const nxt = new Uint8Array(cur.length);
    for (let y=0;y<h;y++){
      for (let x=0;x<w;x++){
        const i = y*w+x;
        if (!cur[i]) continue;
        let ok = true;
        for (const [dx,dy] of dirs){
          const nx=x+dx, ny=y+dy;
          if (nx<0 || ny<0 || nx>=w || ny>=h || !cur[ny*w+nx]) { ok=false; break; }
        }
        if (ok) nxt[i]=1;
      }
    }
    cur = nxt;
  }
  return cur;
}

const alphaFromBinary = (bin: Uint8Array, w:number, h:number) => {
  const out = new ImageData(w,h);
  for (let p=0, i=0; p<bin.length; p++, i+=4){
    out.data[i]=0; out.data[i+1]=0; out.data[i+2]=0; out.data[i+3]= bin[p]?255:0;
  }
  return out;
};
const blurAlpha = (alphaImg: ImageData, r=2) => {
  const w = alphaImg.width, h = alphaImg.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d')!;
  x.putImageData(alphaImg, 0, 0);
  x.filter = `blur(${r}px)`;
  x.drawImage(c, 0, 0);
  x.filter = 'none';
  return x.getImageData(0, 0, w, h);
};
const drawMaskedBase = (base: Img, alpha: ImageData) => {
  const w = alpha.width, h = alpha.height;
  const aC = document.createElement('canvas'); aC.width = w; aC.height = h;
  const aX = aC.getContext('2d')!; aX.putImageData(alpha, 0, 0);
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const x = out.getContext('2d')!;
  x.drawImage(aC, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.drawImage(base as any, 0, 0, w, h);
  x.globalCompositeOperation = 'source-over';
  return out;
};

export function composeOverlay(params: Options): string {
  const { enabled, mode, generated, base, baseMask, opts } = params;
  const w = opts?.w || (generated as any).width;
  const h = opts?.h || (generated as any).height;
  const quality = opts?.quality ?? 0.92;
  const feather = opts?.feather ?? 2;
  const upperCoverage = opts?.upperCoverage ?? 28;
  const shrinkPx = Math.max(0, Math.min(6, opts?.shrinkPx ?? 2)); // 0..6

  // Start with generated image
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(generated as any, 0, 0, w, h);
  if (!enabled) return out.toDataURL('image/jpeg', quality);

  // Mask processing
  const mData = getImageData(baseMask as any, w, h);
  let bin = cleanSmall(binarize(mData, 220), w, h, 0.06); // usuń drobnice <0.06%
  const cov = areaPct(bin);
  const edge = touchesEdges(bin, w, h);

  if (mode === 'smart' && !(cov >= 0.5 && cov <= upperCoverage && !edge)) {
    return out.toDataURL('image/jpeg', quality);
  }

  // kontrakcja (erode) by schować cienkie włosy/nadruki, potem feather
  if (shrinkPx > 0) bin = erode(bin, w, h, shrinkPx);
  let alpha = alphaFromBinary(bin, w, h);
  alpha = blurAlpha(alpha, feather);

  const maskedBase = drawMaskedBase(base, alpha);
  ctx.drawImage(maskedBase, 0, 0, w, h);
  return out.toDataURL('image/jpeg', quality);
}
