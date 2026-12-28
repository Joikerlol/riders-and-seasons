// Plays the way the user did in his two recorded matches: army in one ball at the middle bridge with the king just behind as bait,
// everyone on the nearest enemy squad, step across once the first attackers are dead, squeeze, then a trebuchet and a final assault.
const Sim=require('../../src/sim.js');const {dist}=Sim;
function run(S,side){if(S.over)return;const me=S.sides[side],A=me.ai;if(me.out||S.t<(A.next||0))return;A.next=S.t+1.5;const T=16,WW=Sim.W*T,WH=Sim.H*T,m=(x,y)=>side?{x:WW-x,y:WH-y}:{x,y};
const king=Sim.kingOf(S,side);if(!king)return;const all=Sim.squadsOf(S,side),army=all.filter(u=>u.type!=='trebuchet'),treb=all.filter(u=>u.type==='trebuchet'),keep=S.keeps[side],ek=S.keeps[side^1];
const foes=S.units.filter(u=>u.side!==side&&u.type!=='farmer'&&u.type!=='king'&&Sim.spots(S,side,u)),pw=l=>l.reduce((n,u)=>n+Sim.powerOf(u),0);A.told=A.told||{};
const tell=(us,o,key,w)=>{const go=us.filter(u=>{const t=A.told[u.id];return !t||t.k!==key&&S.t-t.t>(w||0)});if(!go.length)return;go.forEach(u=>A.told[u.id]={k:key,t:S.t});Sim.issue(S,side,go.map(u=>u.id),o)};
// economy, in the order he bought things
const n=t=>all.filter(u=>u.type===t).length,F=Sim.farmersOf(S,side).length,buy=t=>Sim.train(S,side,t);
if(F<2)buy('farmer');else if(!n('spear')&&S.t<60)buy('spear');else if(!n('knight')&&S.t<40&&S.sides[side].gold>=130)buy('knight');else if(n('archer')<2)buy('archer');else if(F<4&&S.t>95)buy('farmer');else if(F<7&&S.t>255&&F<Sim.farmCap(S,side))buy('farmer');else if(S.t>300&&!treb.length&&foes.length<2)buy('trebuchet');else if(army.length<Sim.capOf(S,side)-1)buy(n('archer')<=n('knight')+1?'archer':n('spear')<2?'spear':'knight');
if(A.kx===-1&&!foes.some(f=>dist(f,m(290,480))<190)&&army.length>=2)A.kx=-2;const V=side?[5,4]:[2,1];if(S.t<45&&army.length&&!V.every(i=>S.villages[i].owner===side)){const w=[m(200,568),m(440,688)];V.forEach((i,j)=>{if(S.villages[i].owner!==side&&army[j])tell([army[j]],{kind:'go',...w[j]},'v'+j)});if(S.t>4)tell([king],{kind:'go',...m(287,583)},'k0');return}
const mine=i=>S.villages[i].owner===side,own=S.villages.filter(v=>v.owner===side).length,lost=S.sides[side^1].stat.lost-(me.stat.lost||0);
// where the ball stands: the bridge first, then over it, then village by village
let line=m(288,535),kp=m(290,480);const step=lost>=1&&S.t>55||S.t>150;if(step){line=m(300,415);kp=m(286,484)}
const goals=S.villages.filter(v=>v.owner!==side).sort((a,b)=>dist(a,line)-dist(b,line));if(step&&goals.length&&(lost>=1||S.t>150)&&pw(foes)<pw(army)*.6&&goals[0]){const g=goals[0];if(own<5){line={x:g.x,y:g.y};}}
const hurt=army.filter(u=>u.hp<u.max*(A.told[u.id]&&A.told[u.id].k==='mend'?.92:.32)&&!u.fight),fit=army.filter(u=>!hurt.includes(u));const hv=side?S.villages[5]:S.villages[2];
hurt.forEach(u=>tell([u],{kind:'go',x:hv.x,y:hv.y+(side?-8:8)},'mend',2));
const c=fit.length?{x:fit.reduce((s,u)=>s+u.x,0)/fit.length,y:fit.reduce((s,u)=>s+u.y,0)/fit.length}:keep;
const near=foes.filter(f=>(step||dist(f,line)<150)&&(dist(f,c)<215||fit.some(u=>dist(u,f)<120)||all.some(u=>u.type==='trebuchet'&&dist(u,f)<120)));
const siege=treb.length&&S.t>300&&own>=4;
if(near.length&&pw(fit)>pw(near)*.6){const f=near.sort((a,b)=>dist(a,c)+a.hp/a.max*50-dist(b,c)-b.hp/b.max*50)[0];tell(fit.filter(u=>dist(u,f)<330),{kind:'attack',tid:f.id},'a'+f.id,1)}
else if(siege&&ek.hp<420&&pw(foes)<pw(fit)*.5){tell(fit.concat(treb),{kind:'attack',tid:ek.id},'end')}
else if(fit.length){if(siege)line=m(230,300);const far=fit.filter(u=>dist(u,line)>75);if(far.length)tell(fit,{kind:'go',...line},'l'+(line.x|0)+(line.y|0),3)}
if(treb.length){if(ek.hp>=420)tell(treb,own>=4?{kind:'attack',tid:ek.id}:{kind:'go',...m(280,500)},own>=4?'siege':'wait')}
const threat=foes.filter(f=>dist(f,king)<150);if(threat.length&&pw(fit.filter(u=>dist(u,king)<170))<pw(threat)*1.3){if(A.kx!==-1){A.kx=-1;A.ky=-1;Sim.issue(S,side,[king.id],{kind:'back'})}return}if(A.kx===-1)return;
// the king follows about 70 behind the ball
const d=side?-1:1,kx=step?{x:c.x,y:c.y+d*100}:kp,lim=m(0,378).y,ky=side?Math.min(kx.y,lim):Math.max(kx.y,lim),safe=Sim.nearestOpen(kx.x,ky,S.river);if(S.t>30&&Math.hypot(safe.x-(A.kx||0),safe.y-(A.ky||0))>45){A.kx=safe.x;A.ky=safe.y;Sim.issue(S,side,[king.id],{kind:'go',x:safe.x,y:safe.y})}
}
module.exports={run};
