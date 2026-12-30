// Plays matches against their own mirror image and shows where the two part: node tools/mirror.js duel 12
const Sim=require('../src/sim.js'),AI=require('../src/ai.js');const MAP=process.argv[2]||'duel',N=+process.argv[3]||20,verbose=process.argv[4];
Sim.load(MAP);const W=Sim.W*16,H=Sim.H*16,eps=1e-4;const res=[];
const mir=u=>{const m=JSON.parse(JSON.stringify(u));m.side^=1;for(const [a,L] of [['x',W],['gx',W],['lx',W],['ox',W],['y',H],['gy',H],['ly',H],['oy',H]])if(m[a]!=null)m[a]=L-m[a];m.path=m.path.map(p=>({x:W-p.x,y:H-p.y}));m.face=-m.face;return m};
let same=0;for(let i=0;i<N;i++){const seed=(+process.argv[5]||9000)+i*37,A=Sim.newMatch({map:MAP,fog:1,seed,level:2,bots:[true,true]}),B=Sim.newMatch({map:MAP,fog:1,seed,level:2,bots:[true,true]});for(const S of [A,B])S.sides.forEach(p=>{p.lvl=2;p.boost=1});
B.units=A.units.map(mir);let k=0,div=null;const key=u=>u.type+u.id;
while(!A.over&&!B.over&&A.t<1000){AI.run(A,0);AI.run(A,1);AI.run(B,1);AI.run(B,0);const evA=A.events.length;
if(A.seed!==B.seed){div='rnd after AI';break}
const cmp=when=>{if(A.units.length!==B.units.length)return when+' count '+A.units.length+' '+B.units.length;for(let j=0;j<A.units.length;j++){const a=A.units[j],b=B.units[j];if(a.type!==b.type||a.side===b.side)return when+' order '+a.type+a.side+' '+b.type+b.side;for(const [f,v] of [['x',W-b.x],['y',H-b.y],['hp',b.hp],['gx',W-b.gx],['gy',H-b.gy],['mode',b.mode]])if(typeof v==='number'?Math.abs(a[f]-v)>eps:a[f]!==v)return (process.argv[4]&&console.log(JSON.stringify([a,mir(b)].map(u=>({id:u.id,x:u.x,y:u.y,gx:u.gx,gy:u.gy,path:u.path,calm:u.calm,rp:u.repath,ch:u.chase,back:u.back,foe:u.foe,tid:u.tid,stamp:u.stamp})))),when)+' '+a.type+' side'+a.side+' '+f+' '+a[f]+' v '+v+' at '+a.x.toFixed(1)+','+a.y.toFixed(1)+' mode '+a.mode+' foe '+a.foe+' path '+a.path.length+'/'+b.path.length}
for(const s of [0,1])if(Math.abs(A.sides[s].gold-B.sides[s^1].gold)>eps||Math.abs(A.sides[s].food-B.sides[s^1].food)>eps)return when+' purse side'+s;if(A.riders.length!==B.riders.length)return when+' riders';for(const a of A.riders){const b=B.riders.find(q=>q.id===a.id);if(!b||Math.abs(a.x-W+b.x)>eps||Math.abs(a.y-H+b.y)>eps||a.back!==b.back)return when+' rider side'+a.side+' '+[a.x,b&&W-b.x,a.y,b&&H-b.y,a.back,b&&b.back].join(' ')}return null};
div=cmp('AI');if(div)break;Sim.step(A);Sim.step(B);A.events.length=B.events.length=0;div=cmp('step');if(div)break;k++}
if(!div)same++;else res.push('seed '+seed+' t='+A.t.toFixed(2)+' '+div)}
console.log(MAP,'exact mirrors',same,'of',N);console.log(res.slice(0,12).join('\n'))
