// Plays the way the user did in his recorded Version 27 match: a small army to the bridge with the king behind it, straight on to the
// enemy's forward village when nobody stands there, then the west village, and holds that ground. It eats lone squads, keeps out of
// reach of the castle, lets five villages pay for more men, and only then brings a trebuchet.
const Sim=require('../../src/sim.js');const {dist}=Sim;
function run(S,side){if(S.over)return;const me=S.sides[side],A=me.ai;if(me.out||S.t<(A.next||0))return;A.next=S.t+1.5;const T=16,WW=Sim.W*T,WH=Sim.H*T,m=(x,y)=>side?{x:WW-x,y:WH-y}:{x,y},I=i=>side?[3,4,5,0,1,2][i]:i;
const king=Sim.kingOf(S,side);if(!king)return;const all=Sim.squadsOf(S,side),army=all.filter(u=>u.type!=='trebuchet'),treb=all.filter(u=>u.type==='trebuchet'),keep=S.keeps[side],ek=S.keeps[side^1],V=S.villages;
const foes=S.units.filter(u=>u.side!==side&&u.type!=='farmer'&&u.type!=='king'&&Sim.spots(S,side,u)),pw=l=>l.reduce((n,u)=>n+Sim.powerOf(u),0);A.told=A.told||{};
const memo=A.memo=A.memo||{};for(const f of foes)memo[f.id]={p:Sim.powerOf(f),t:S.t,x:f.x,y:f.y};for(const i in memo)if(S.t-memo[i].t>60||!S.units.some(u=>u.id==i))delete memo[i];const known=Object.values(memo).reduce((n,o)=>n+o.p,0);
const tell=(us,o,key,w)=>{const go=us.filter(u=>{const t=A.told[u.id];return !t||t.k!==key&&S.t-t.t>(w||0)});if(!go.length)return;go.forEach(u=>A.told[u.id]={k:key,t:S.t});Sim.issue(S,side,go.map(u=>u.id),o)};
// economy in the order he bought things: knight, archer, worker, archer, spears, worker, knight, two workers, spears, then archers
const n=t=>all.filter(u=>u.type===t).length,F=Sim.farmersOf(S,side).length,buy=t=>Sim.train(S,side,t),own=V.filter(v=>v.owner===side).length,cap=Sim.capOf(S,side);
if(S.t<200&&!n('knight')&&!A.kn){if(typeof buy('knight')==='object')A.kn=1}else if(!n('archer'))buy('archer');else if(F<3)buy('farmer');else if(n('archer')<2)buy('archer');else if(!n('spear'))buy('spear');else if(F<4)buy('farmer');
else if(army.length<4)buy(n('knight')<2?'knight':'spear');else if(F<(S.t<400?6:7)&&F<Sim.farmCap(S,side)&&!foes.length)buy('farmer');else if(S.t>500&&own>=4&&!treb.length&&pw(army)>known*1.1){if(me.gold>=220)buy('trebuchet')}
else if(army.length<cap)buy(n('spear')<2?'spear':n('archer')<4?'archer':'knight');
// workers: his extra teams dig in both mines
for(const u of Sim.farmersOf(S,side)){if(foes.some(f=>dist(f,u)<100)){if(dist(u,keep)>90)tell([u],{kind:'back'},'flee',3);continue}if(u.path.length)continue;const fl=Sim.FIELDS,dig=u.field>=0&&fl[u.field].gold;if(u.field>=0&&(dig?me.food>45:me.food<90)||S.t<(u.shift||0))continue;
const pick=g=>{const bad=new Set();fl.forEach((f,i)=>{if(!!f.gold!==g||foes.some(e=>dist(e,f)<170))bad.add(i)});return Sim.freeField(S,side,keep.x,keep.y,g&&own>=4?640:430,u,bad)};const g=me.food>=90;let i=pick(g);if(i<0&&u.field<0)i=pick(!g);if(i>=0){u.shift=S.t+25;tell([u],{kind:'go',x:fl[i].x,y:fl[i].y},'w'+i+(S.t/25|0),3)}}
if(S.t<45){const w=[1,2].map(i=>V[I(i)]);w.forEach((v,j)=>{if(v.owner!==side&&army[j])tell([army[j]],{kind:'go',x:v.x,y:v.y},'v'+j)});if(S.t>14)tell([king],{kind:'go',...m(291,560)},'k0');if(w.some(v=>v.owner!==side))return}
const ring=f=>dist(f,ek)<230,v5=V[I(5)],v4=V[I(4)],hurt=army.filter(u=>u.hp<u.max*(A.told[u.id]&&A.told[u.id].k==='mend'?.9:.4)&&!u.fight),fit=army.filter(u=>!hurt.includes(u)),hv=V[I(2)];
hurt.forEach(u=>tell([u],{kind:'go',x:hv.x,y:hv.y+(side?-8:8)},'mend',2));if(!fit.length){if(!king.inside)tell([king],{kind:'back'},'kb',5);return}
const c={x:fit.reduce((s,u)=>s+u.x,0)/fit.length,y:fit.reduce((s,u)=>s+u.y,0)/fit.length},P=pw(fit);
// the line he holds: the bridge, his next village, then the ground between the two he took
const at=v=>Object.values(memo).filter(o=>dist(o,v)<170).reduce((n,o)=>n+o.p,0),siege=treb.length&&P>known*.9;let line=m(300,470);
if(S.t>75&&P>at(v5)*1.1&&fit.length>=2)line=v5.owner===side?m(250,385):{x:v5.x,y:v5.y};
if(v5.owner===side&&P>at(v4)*1.1&&S.t>130)line=v4.owner===side?m(230,365):{x:v4.x,y:v4.y};
const lost=V.filter(v=>v.owner!==side&&Sim.homeSide(side,v)).sort((a,b)=>dist(a,c)-dist(b,c))[0];if(lost&&P>at(lost)*1.1)line={x:lost.x,y:lost.y};
if(siege)line=m(240,300);
const near=foes.filter(f=>(siege||!ring(f)||f.hp<f.max*.35)&&(dist(f,line)<185||fit.some(u=>dist(u,f)<110)));
if(near.length&&P>pw(near)*.75){const f=near.sort((a,b)=>dist(a,c)+a.hp/a.max*60-dist(b,c)-b.hp/b.max*60)[0];tell(fit.filter(u=>dist(u,f)<330),{kind:'attack',tid:f.id},'a'+f.id,1)}
else if(near.length&&P<pw(near)*.55&&!siege)tell(fit,{kind:'go',...m(290,545)},'away',4);
else if(siege&&ek.hp<450&&!foes.length)tell(fit.concat(treb),{kind:'attack',tid:ek.id},'end');
else if(fit.some(u=>dist(u,line)>70))tell(fit,{kind:'go',x:line.x,y:line.y},'l'+(line.x|0)+(line.y|0),3);
if(treb.length&&ek.hp>=450)tell(treb,siege?{kind:'attack',tid:ek.id}:{kind:'go',...m(280,400)},siege?'siege':'wait',6);
if(S.t>400&&me.gold>200&&!S.towers.some(w=>w.side===side)){const u=fit.find(u=>u.mode==='hold'&&!foes.length&&!Sim.whyTower(S,side,u));if(u)Sim.issue(S,side,[u.id],{kind:'tower'})}
const threat=foes.filter(f=>dist(f,king)<175),guard=pw(fit.filter(u=>dist(u,king)<150)),d=side?-1:1;
if(threat.length&&(guard<pw(threat)*1.5||king.hp<king.max*.75)||king.hp<king.max*.5){A.kb=S.t+10;if(A.kx!==-1){A.kx=-1;A.ky=-1;Sim.issue(S,side,[king.id],{kind:'back'})}return}if(S.t<(A.kb||0))return;
const lim=m(0,395).y,ky=c.y+d*110,safe=Sim.nearestOpen(c.x,side?Math.min(ky,lim):Math.max(ky,lim),S.river);if(Math.hypot(safe.x-(A.kx||0),safe.y-(A.ky||0))>45){A.kx=safe.x;A.ky=safe.y;Sim.issue(S,side,[king.id],{kind:'go',x:safe.x,y:safe.y})}
}
module.exports={run};
