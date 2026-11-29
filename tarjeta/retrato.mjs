// Builds tarjeta/retrato.json from the profile photo (run once, locally): the photo is decoded with ffmpeg to
// full.rgb (460x460 RGB) and each cell keeps a character (by brightness) and the photo colour. The photo is not stored here.
// Retrato ASCII en color: densidad por luminosidad y cada letra con el color de la foto.
import fs from 'node:fs';
const N=460,rgb=fs.readFileSync('full.rgb');
const X0=118,X1=422,Y0=0,Y1=420,W=Number(process.argv[2]??68),CW=Number(process.argv[3]??5.1),LH=Number(process.argv[4]??11);
const H=Math.round(W*CW/LH*(Y1-Y0)/(X1-X0));
const dentro=(x,y)=>{const e=((x-272)/123)**2+((y-183)/180)**2;if(e<1)return true;
  if(y>300&&y<380&&Math.abs(x-268)<100)return true; if(y>=360)return Math.abs(x-268)<120+(y-360)*2.2; return false;};
const RAMPA=".,:;i1tfLCG08@";
const celdas=[];
for(let r=0;r<H;r++){const fila=[];for(let c=0;c<W;c++){
  const xa=X0+c*(X1-X0)/W,xb=X0+(c+1)*(X1-X0)/W,ya=Y0+r*(Y1-Y0)/H,yb=Y0+(r+1)*(Y1-Y0)/H;
  let R=0,G=0,B=0,n=0,k=0;for(let y=Math.floor(ya);y<Math.ceil(yb);y++)for(let x=Math.floor(xa);x<Math.ceil(xb);x++){const i=(y*N+x)*3;R+=rgb[i];G+=rgb[i+1];B+=rgb[i+2];n++;if(dentro(x,y))k++;}
  R/=n;G/=n;B/=n;fila.push({R,G,B,m:k/n,l:(.299*R+.587*G+.114*B)/255});}celdas.push(fila);}
// Realce local (cejas, ojos, nariz, boca) y ecualización dentro de la silueta.
const Lm=celdas.map(f=>f.map(c=>c.l));
for(let r=0;r<H;r++)for(let c=0;c<W;c++){let s=0,n=0;for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){const rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>=H||cc>=W)continue;s+=Lm[rr][cc];n++;}
  celdas[r][c].e=Lm[r][c]+1.1*(Lm[r][c]-s/n);}
const orden=celdas.flat().filter(c=>c.m>=.5).map(c=>c.e).sort((a,b)=>a-b);
const rango=x=>{let lo=0,hi=orden.length;while(lo<hi){const m=(lo+hi)>>1;if(orden[m]<x)lo=m+1;else hi=m;}return lo/orden.length;};
const q=v=>Math.min(255,Math.round(v/8)*8),hex=col=>'#'+col.map(v=>q(v).toString(16).padStart(2,'0')).join('');
function variante(oscuro){return celdas.map(f=>f.map(c=>{
  if(c.m<.5)return null;
  const q0=rango(c.e),d=oscuro?q0:1-q0,ch=RAMPA[Math.min(RAMPA.length-1,Math.round(Math.pow(d,1.1)*(RAMPA.length-1)))];
  // Fondo oscuro: lo claro se ve denso y brillante. Fondo claro: al revés, como un dibujo en papel.
  const meta=oscuro?.18+.82*q0:.05+.55*q0,k=meta/Math.max(.05,c.l);
  return [ch,hex([c.R,c.G,c.B].map(v=>Math.round(v*k)))];}));}
const out={W,H,oscuro:variante(true),claro:variante(false)};
fs.writeFileSync('retrato.json',JSON.stringify(out));console.log(W+'x'+H);
