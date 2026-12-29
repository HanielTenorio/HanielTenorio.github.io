/* Ouvido rápido do Treino de Guitarra: roda na linha de áudio, a cada ~5 ms.
   1. acha o ataque da palhetada;
   2. olha só o som depois do ataque e confere se ele tem o período da nota esperada;
   3. mede também a altura geral, para dizer qual nota soou quando não é a esperada. */
const SR=sampleRate,DEC=Math.max(1,Math.round(SR/24000)),FS=SR/DEC,TAM=2048;
const periodo=p=>FS/(440*2**((p-69)/12));
class Ouvido extends AudioWorkletProcessor{
  constructor(){super();this.x=new Float32Array(TAM);this.n=0;this.ac=0;this.k=0;this.hop=0;this.pic=[];this.atk=-1;this.ult=-1e9;this.alvos=[];this.w=new Float32Array(1024);this.des=0;this.gt=0;this.port.onmessage=e=>{if(Array.isArray(e.data))this.alvos=e.data;else{this.des=e.data.cents/100;this.gt=e.data.gate}}}
  janela(de,L){const w=this.w;for(let i=0;i<L;i++)w[i]=this.x[(de+i)%TAM];return w}
  /* correlação normalizada num atraso só */
  cor(w,L,t){let r=0,e=0;for(let i=0;i<L-t;i++){const a=w[i],b=w[i+t];r+=a*b;e+=a*a+b*b}return e>0?2*r/e:0}
  confere(w,L,p){
    const T=periodo(p+this.des);if(L<T*1.95+4)return false;
    const a=Math.floor(T*.95),z=Math.ceil(T*1.05);let m=a,v=[];for(let t=a-1;t<=z+1;t++){const c=this.cor(w,L,t);v[t]=c;if(t>=a&&t<=z&&c>(v[m]??-1))m=t}
    if(v[m]<.86||v[m]<v[m-1]||v[m]<v[m+1])return false;
    const dv=v[m-1]-2*v[m]+v[m+1],q=m+(dv?(v[m-1]-v[m+1])/(2*dv):0);
    if(Math.abs(12*Math.log2(T/q))>.42)return false;
    for(const d of[3,1.5]){const t=Math.round(T/d);if(t>4&&this.cor(w,L,t)>v[m]*.95)return false}
    return true;
  }
  altura(w,N){
    const a=Math.floor(FS/1400),z=Math.min(N>>1,Math.ceil(FS/72)),v=new Float32Array(z+2);let e=0;for(let i=0;i<N;i++)e+=2*w[i]*w[i];
    for(let t=1;t<=z+1;t++){e-=w[t-1]*w[t-1]+w[N-t]*w[N-t];let r=0;for(let i=0;i<N-t;i++)r+=w[i]*w[i+t];v[t]=e>0?2*r/e:0}
    let t=1;while(t<z&&v[t]>0)t++;const pk=[];let mx=0;
    while(t<=z){while(t<=z&&v[t]<=0)t++;let b=0;while(t<=z&&v[t]>0){if(v[t]>v[t-1]&&v[t]>=v[t+1]&&(!b||v[t]>v[b]))b=t;t++}if(b>=a){pk.push(b);mx=Math.max(mx,v[b])}}
    this.c=mx;if(mx<.8)return null;const p=pk.find(q=>v[q]>=mx*.9),dv=v[p-1]-2*v[p]+v[p+1];
    return 69+12*Math.log2(FS/(p+(dv?(v[p-1]-v[p+1])/(2*dv):0))/440);
  }
  process(ins){
    const ch=ins[0];if(!ch||!ch[0])return true;const N=ch[0].length;let pk=0,df=0;
    /* guitarra em um canal só: fica com o mais forte */
    if(ch.length>1){this.e=this.e||[0,0];for(let c=0;c<2;c++){let s=0;for(let i=0;i<N;i+=4)s+=ch[c][i]*ch[c][i];this.e[c]=this.e[c]*.995+s}const m=this.cn||0;if(this.e[1-m]>this.e[m]*3)this.cn=1-m}
    for(let i=0;i<N;i++){this.ac+=ch[this.cn||0][i]||0;if(++this.k===DEC){const y=this.ac/DEC;df+=Math.abs(y-(this.y||0));this.y=y;this.x[this.n%TAM]=y;this.n++;this.ac=0;this.k=0;if(Math.abs(y)>pk)pk=Math.abs(y)}}
    /* ataque: o pico ou a variação salta em relação aos últimos 30 ms */
    const P=this.pic;P.push([pk,df]);if(P.length>13)P.shift();
    if(P.length>8&&pk>(this.gt?Math.max(.0015,this.gt*1.4):.003)&&this.n-this.ult>FS*.055){let a=0,b=0;for(let i=0;i<P.length-2;i++){a=Math.max(a,P[i][0]);b=Math.max(b,P[i][1])}
      if(pk>a*1.35+.002||df>b*1.7+.01){this.ult=this.n;this.atk=Math.max(0,this.n-Math.ceil(2*N/DEC));this.port.postMessage({a:1,t:this.seg(this.atk)})}}
    if(++this.hop%2||this.n<TAM)return true;
    if(this.atk>=0&&this.alvos.length){const L=Math.min(1000,this.n-this.atk);if(L>FS*.05)this.atk=-1;
      else if(L>FS*.006){const w=this.janela(this.atk,L),q=this.alvos.find(p=>this.confere(w,L,p)||L>FS*.012&&this.confere(this.janela(this.atk+Math.round(FS*.004),L-Math.round(FS*.004)),L-Math.round(FS*.004),p));if(q!==undefined){this.port.postMessage({q,t:this.seg(this.atk)});this.atk=-1}}}
    if(this.hop%4)return true;
    let r=0;for(let i=0;i<1024;i++){const y=this.x[(this.n-1-i+TAM)%TAM];r+=y*y}r=Math.sqrt(r/1024);
    let h=null;this.c=0;if(r>(this.gt||.0015)*.9){h=this.altura(this.janela(this.n-512,512),512);if(h===null||h<54.5||this.c<.9)h=this.altura(this.janela(this.n-768,768),768)}
    this.port.postMessage({r,h,c:this.c,t:currentTime,u:this.seg(this.ult)});return true;
  }
  seg(n){return currentTime+128/SR-(this.n-n)/FS}
}
registerProcessor('ouvido',Ouvido);
