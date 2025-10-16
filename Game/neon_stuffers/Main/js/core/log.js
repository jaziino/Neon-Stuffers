export function pushLog(logEl, html){
  const p=document.createElement('p'); p.innerHTML=html; logEl.appendChild(p); logEl.scrollTop=logEl.scrollHeight;
}