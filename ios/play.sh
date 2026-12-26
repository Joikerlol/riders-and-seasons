#!/bin/bash
# Plays the test build on a simulated iPhone and fails if anything is off. Screenshots go to shots/.
set -euo pipefail
mkdir -p shots; ID_APP=com.joikerlol.ayeartoreign
xcodebuild build -project ios/Reign.xcodeproj -scheme Reign -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath build/sim ARCHS="$(uname -m)" CODE_SIGNING_ALLOWED=NO -quiet
read -r SIM NAME < <(xcrun simctl list devices available -j | python3 -c "
import json,sys,re
c=[]
for r,l in json.load(sys.stdin)['devices'].items():
    m=re.search(r'iOS-(\d+)-(\d+)',r)
    for x in l:
        n=re.match(r'iPhone (\d+) Pro Max',x['name'])
        if m and n: c.append((int(m[1]),int(m[2]),int(n[1]),x['udid'],x['name']))
b=max(c); print(b[3],b[4],'on iOS',f'{b[0]}.{b[1]}')")
echo "Using $NAME"; date
xcrun simctl boot "$SIM"; xcrun simctl bootstatus "$SIM" -b | tail -1; date
xcrun simctl status_bar "$SIM" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3 || true
xcrun simctl install "$SIM" build/sim/Build/Products/Debug-iphonesimulator/Reign.app

ask() {   # name, what the answer must contain, script
  local box; box=$(xcrun simctl get_app_container "$SIM" $ID_APP data)/Documents/result.txt; rm -f "$box"
  xcrun simctl terminate "$SIM" $ID_APP 2>/dev/null || true
  SIMCTL_CHILD_REIGN_TEST="const W=s=>new Promise(r=>setTimeout(r,s*1000)),Q=q=>document.querySelector(q),U=async(f,s)=>{for(let i=0;i<s*4&&!f();i++)await W(.25);return !!f()};$3" xcrun simctl launch "$SIM" $ID_APP > /dev/null
  for _ in $(seq 1 180); do [ -s "$box" ] && break; sleep 1; done
  sleep 6; xcrun simctl io "$SIM" screenshot "shots/$1.png" > /dev/null 2>&1
  local got; got=$(cat "$box" 2>/dev/null || echo "no answer"); echo "$1: $got"
  for want in $2; do [[ "$got" == *"$want"* ]] || { echo "::error::$1: expected $want"; FAILED=1; }; done
}
FAILED=
ask 1-title "fonts=true oops=false" "await U(()=>window.__game,30);await document.fonts.ready;await W(2);const f=[...document.fonts].filter(x=>x.status==='loaded').map(x=>x.family.replace(/\"/g,''));return 'fonts='+(f.some(x=>/Pixelify/.test(x))&&f.some(x=>/Jacquard/.test(x)))+' oops='+!Q('#oops').hidden+' size='+innerWidth+'x'+innerHeight+' card='+getComputedStyle(Q('#title .card')).paddingTop+' go='+getComputedStyle(Q('#title .go')).paddingBottom"
ask 2-play "running=true saved=true oops=false" "await U(()=>window.__game,30);Q('#start').click();await W(9);const t=__game.S.t;return 'running='+(t>3)+' t='+t.toFixed(1)+' saved='+Object.keys(localStorage).some(k=>(localStorage[k]||'').length>2000)+' oops='+!Q('#oops').hidden"
ask 3-resume "offered=true went_on=true" "await U(()=>window.__game,30);const o=!Q('#resume').hidden;Q('#resume').click();await W(3);__game.sel.add(Sim.kingOf(__game.S,0).id);await W(1);return 'offered='+o+' went_on='+(__game.S.t>5)+' t='+__game.S.t.toFixed(1)"
ask 4-host "code=5 shareSheet=true" "await U(()=>window.__game,30);Q('#duel').click();Q('#host1').click();await U(()=>Q('#fcode').textContent.length>4,60);const c=Q('#fcode').textContent;let e='none';try{Q('#invite').click()}catch(x){e=x.message}await W(4);return 'code='+c.length+' problem='+e+' origin='+location.origin+' status='+Q('#fstat').textContent"
[ -z "$FAILED" ]
