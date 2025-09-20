
export function fitCropToImage(){
  const img = document.getElementById('photo') as HTMLImageElement;
  const crop = document.getElementById('crop') as HTMLDivElement;
  const stage = document.getElementById('stage') as HTMLDivElement;
  if(!img || !crop || !stage) return;

  const r = img.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  
  crop.style.left = `${r.left - s.left}px`;
  crop.style.top = `${r.top - s.top}px`;
  crop.style.width = `${r.width}px`;
  crop.style.height = `${r.height}px`;
}

export function enableHandles(){
  const crop = document.getElementById('crop') as HTMLDivElement;
  const stage = document.getElementById('stage') as HTMLDivElement;
  if(!crop || !stage) return ()=>{};
  let startX=0,startY=0,startW=0,startH=0,startL=0,startT=0,drag='';
  
  function mdown(e:MouseEvent){
    const t=e.target as HTMLElement; if(!t.classList.contains('handle')) return;
    e.preventDefault(); 
    e.stopPropagation();
    drag = Array.from(t.classList).find(c=>['t','b','l','r','tl','tr','bl','br'].includes(c)) || '';
    const rc=crop.getBoundingClientRect(), rs=stage.getBoundingClientRect();
    startX=e.clientX; startY=e.clientY; startW=rc.width; startH=rc.height; startL=rc.left-rs.left; startT=rc.top-rs.top;
    window.addEventListener('mousemove',mmove); window.addEventListener('mouseup',mup);
  }

  function mmove(e:MouseEvent){
    const dx=e.clientX-startX, dy=e.clientY-startY; let w=startW, h=startH, l=startL, t=startT;
    if(drag.includes('r')) w = Math.max(32, startW + dx);
    if(drag.includes('l')) { w = Math.max(32, startW - dx); l = startL + dx; }
    if(drag.includes('b')) h = Math.max(32, startH + dy);
    if(drag.includes('t')) { h = Math.max(32, startH - dy); t = startT + dy; }
    
    // Boundary checks
    const sRect = stage.getBoundingClientRect();
    const iRect = (document.getElementById('photo') as HTMLImageElement).getBoundingClientRect();
    const maxW = sRect.width;
    const maxH = sRect.height;
    const iLeft = iRect.left - sRect.left;
    const iTop = iRect.top - sRect.top;
    
    if (l < 0) { w += l; l = 0; }
    if (t < 0) { h += t; t = 0; }
    if (l + w > maxW) { w = maxW - l; }
    if (t + h > maxH) { h = maxH - t; }
    
    crop.style.width=`${w}px`; crop.style.height=`${h}px`; crop.style.left=`${l}px`; crop.style.top=`${t}px`;
  }

  function mup(){
    window.removeEventListener('mousemove',mmove); window.removeEventListener('mouseup',mup);
  }

  stage.addEventListener('mousedown',mdown);
  
  return () => {
    stage.removeEventListener('mousedown', mdown);
    window.removeEventListener('mousemove', mmove);
    window.removeEventListener('mouseup', mup);
  };
}

export function initRatioEditor(){ 
    fitCropToImage(); 
    const cleanupHandles = enableHandles(); 
    window.addEventListener('resize',fitCropToImage); 

    return () => {
        window.removeEventListener('resize', fitCropToImage);
        cleanupHandles();
    }
}
