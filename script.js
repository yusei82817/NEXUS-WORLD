(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const sections = [
    {name:"Intro", lines:[
      "まだ見ぬ世界の、その向こうへ","新しい扉が開いてゆく","無限に広がる空の下","僕らの物語が始まる"
    ], notes:["G4 A4 C5 B4 A4 G4 E4 G4","E4 G4 A4 G4 E4 D4 C4 D4","G4 A4 C5 D5 C5 A4 G4 A4","C5 B4 A4 G4 A4 G4 E4 C5"], barsPerLine:2, chordSet:["C","G","Am","F"]},
    {name:"Verse 1", lines:[
      "見慣れた景色を飛び越えて","知らない街へと歩き出す","誰かが描いた夢の続き","今、この手で創り出そう",
      "交差する声、重なる想い","違う未来を持つ僕らが","ひとつの場所に集うとき","世界は動き始める"
    ], notes:["E4 G4 A4 G4 E4 D4 C4 D4","E4 G4 A4 C5 A4 G4 E4 D4","G4 A4 C5 A4 G4 E4 D4 E4","G4 A4 C5 D5 C5 A4 G4 G4","E4 G4 A4 C5 B4 A4 G4 E4","G4 A4 C5 B4 A4 G4 E4 D4","E4 G4 A4 C5 D5 C5 A4 G4","G4 A4 C5 B4 A4 G4 E4 C4"], barsPerLine:2, chordSet:["C","G","Am","Em","F","C","Dm","G"]},
    {name:"Pre-Chorus", lines:[
      "境界線なんて越えてゆけ","距離も時間も飛び越えて","ここにいる意味を探しながら","新しい明日を描こう"
    ], notes:["A4 B4 C5 D5 C5 B4 A4 G4","A4 C5 D5 E5 D5 C5 B4 A4","G4 A4 B4 C5 D5 C5 B4 G4","A4 B4 C5 D5 E5 D5 C5 C5"], barsPerLine:2, chordSet:["Am","F","C","G"]},
    {name:"Chorus", lines:[
      "Welcome to NEXUS WORLD / この世界の果てまでも","繋がる心が未来を照らす / We are the ones who make the world",
      "Welcome to NEXUS WORLD / 終わらない夢を抱いて","現実のその先へ踏み出そう / ここから始まる OUR NEW WORLD"
    ], notes:["C5 C5 D5 E5 G5 E5 D5 C5 G4 A4 C5 D5 E5 D5 C5 G4","E5 E5 D5 C5 D5 E5 G5 E5 D5 C5 A4 C5 D5 C5 B4 G4","C5 C5 D5 E5 G5 E5 D5 C5 A4 C5 D5 E5 D5 C5 A4 G4","E5 D5 C5 D5 E5 G5 E5 D5 C5 A4 G4 A4 C5 D5 C5 C5"], barsPerLine:4, chordSet:["C","G","Am","F","C","G","F","G","C","G","Am","F","Dm","F","G","G"]},
    {name:"Verse 2", lines:[
      "街の灯りが夜を彩り","誰かの暮らしが動き出す","働くことも、遊ぶことも","すべてがここに繋がってる",
      "まだ存在しない景色さえ","僕らの手なら生み出せる","ひとりの小さなアイデアが","世界を変える日が来る"
    ], notes:["E4 G4 A4 C5 A4 G4 E4 D4","E4 G4 A4 C5 B4 A4 G4 E4","G4 A4 C5 D5 C5 A4 G4 E4","G4 A4 C5 B4 A4 G4 E4 C4","E4 G4 A4 C5 D5 C5 A4 G4","G4 A4 C5 D5 E5 D5 C5 A4","A4 C5 D5 E5 D5 C5 B4 A4","G4 A4 C5 D5 C5 B4 G4 C5"], barsPerLine:2, chordSet:["C","G","Am","Em","F","C","Dm","G"]},
    {name:"Bridge", lines:[
      "もしも道に迷ったとしても","この世界に居場所がある","無数の可能性を抱きしめて","その先へ / Beyond the sky / Beyond the time",
      "僕らが創る新しい時代","No dream is too far away"
    ], notes:["A4 C5 D5 C5 B4 A4 G4 E4","G4 A4 C5 D5 C5 A4 G4 G4","A4 C5 D5 E5 D5 C5 B4 A4","G4 A4 C5 D5 E5 D5 C5 A4","C5 D5 E5 G5 E5 D5 C5 B4","A4 C5 D5 C5 B4 A4 G4 C5"], barsPerLine: [2,1,1,1,1,2], chordSet:["Am","F","C","G","Am","F","G","G"]},
    {name:"Final Chorus", lines:[
      "Welcome to NEXUS WORLD / この世界の果てまでも","無数の出会いが未来を変える / We are the ones who make the world",
      "Welcome to NEXUS WORLD / まだ知らない明日へ","想像を現実に変えてゆこう / ここから広がる OUR NEW WORLD"
    ], notes:["C5 D5 E5 G5 A5 G5 E5 D5 C5 D5 E5 G5 E5 D5 C5 G4","E5 G5 A5 G5 E5 D5 C5 D5 E5 G5 A5 G5 E5 D5 C5 B4","C5 D5 E5 G5 A5 G5 E5 D5 C5 D5 E5 G5 E5 D5 C5 A4","E5 G5 A5 G5 E5 D5 C5 D5 E5 G5 E5 D5 C5 B4 C5 C5"], barsPerLine:4, chordSet:["C","G","Am","F","C","G","F","G","C","G","Am","F","Dm","F","G","C"]},
    {name:"Outro", lines:[
      "ひとつの世界、無限の可能性","ここは、僕らが生きる場所","NEXUS WORLD..."
    ], notes:["G4 A4 C5 D5 C5 A4 G4 E4","E4 G4 A4 C5 G4 E4 D4 C4","C5 G4 E4 D4 C4 C4 C4 C4"], barsPerLine:[2,2,4], chordSet:["F","G","C","C","F","G","C","C"]}
  ];

  const chordNotes = {C:["C3","E3","G3"],G:["G2","D3","G3"],Am:["A2","E3","A3"],F:["F2","C3","F3"],Em:["E2","B2","E3"],Dm:["D3","A3","D4"]};
  const roots = {C:"C2",G:"G2",Am:"A2",F:"F2",Em:"E2",Dm:"D2"};
  const semitones = {C:0,"C#":1,D:2,"D#":3,E:4,F:5,"F#":6,G:7,"G#":8,A:9,"A#":10,B:11};
  const freq = note => {const m=note.match(/^([A-G]#?)([0-8])$/);return 440*Math.pow(2,(((+m[2]+1)*12+semitones[m[1]])-69)/12)};
  const rhythm = [1,1,.5,.5,1,1,1,2];
  const melody=[], lyricSpans=[], chords=[];
  let cursor=0, barNumber=0;
  sections.forEach((section,si)=>{
    section.lines.forEach((line,li)=>{
      const bars=Array.isArray(section.barsPerLine)?section.barsPerLine[li]:section.barsPerLine;
      const duration=bars*4, pitches=section.notes[li].split(" ");
      const weights=pitches.map((_,ni)=>rhythm[ni%rhythm.length]);
      const scale=duration/weights.reduce((sum,value)=>sum+value,0);
      let local=0;
      pitches.forEach((note,ni)=>{
        const beats=weights[ni]*scale;
        melody.push({note,start:cursor+local,beats,bar:Math.floor((cursor+local)/4)+1,section:si,line:li});
        local+=beats;
      });
      if(local<duration) melody.push({note:pitches[pitches.length-1],start:cursor+local,beats:duration-local,bar:Math.floor((cursor+local)/4)+1,section:si,line:li});
      lyricSpans.push({start:cursor,end:cursor+duration,section:si,line:li,text:line});
      cursor+=duration;
    });
    const sectionBars=section.lines.reduce((sum,_,i)=>sum+(Array.isArray(section.barsPerLine)?section.barsPerLine[i]:section.barsPerLine),0);
    for(let b=0;b<sectionBars;b++){chords.push({start:barNumber*4,chord:section.chordSet[b%section.chordSet.length]});barNumber++;}
  });
  const totalBeats=cursor, totalBars=barNumber;
  const playBtn=$("playBtn"),pauseBtn=$("pauseBtn"),stopBtn=$("stopBtn"),tempoInput=$("tempo"),volumeInput=$("volume"),visualizer=$("visualizer");
  let audio=null,master=null,compressor=null,startedAt=0,offset=0,raf=0,active=false,scheduled=false,tempo=120,volume=.65;
  function ensureAudio(){if(audio)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error("このブラウザはWeb Audio APIに対応していません。");audio=new AC();master=audio.createGain();master.gain.value=volume;compressor=audio.createDynamicsCompressor();compressor.threshold.value=-18;compressor.knee.value=18;compressor.ratio.value=4;compressor.attack.value=.004;compressor.release.value=.18;master.connect(compressor);compressor.connect(audio.destination);}
  function tone(note,start,duration,wave,level,decay=true){
    const osc=audio.createOscillator(),gain=audio.createGain();osc.type=wave;osc.frequency.setValueAtTime(freq(note),start);
    gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(level,start+.018);
    if(decay){gain.gain.exponentialRampToValueAtTime(.0001,Math.max(start+.025,start+duration));}else{gain.gain.setValueAtTime(level*.72,Math.max(start+.025,start+duration-.05));gain.gain.linearRampToValueAtTime(.0001,start+duration);}
    osc.connect(gain);gain.connect(master);osc.start(start);osc.stop(start+duration+.03);
  }
  function drum(start,type){
    const osc=audio.createOscillator(),gain=audio.createGain();
    if(type==="kick"){osc.type="sine";osc.frequency.setValueAtTime(125,start);osc.frequency.exponentialRampToValueAtTime(42,start+.13);gain.gain.setValueAtTime(.55,start);gain.gain.exponentialRampToValueAtTime(.001,start+.18);}
    else if(type==="snare"){osc.type="triangle";osc.frequency.setValueAtTime(190,start);gain.gain.setValueAtTime(.18,start);gain.gain.exponentialRampToValueAtTime(.001,start+.12);}
    else{osc.type="square";osc.frequency.setValueAtTime(7500,start);gain.gain.setValueAtTime(.045,start);gain.gain.exponentialRampToValueAtTime(.001,start+.035);}
    osc.connect(gain);gain.connect(master);osc.start(start);osc.stop(start+(type==="hat"?.04:.2));
  }
  function schedule(fromBeat,base){
    const sec=60/tempo;
    melody.forEach(n=>{if(n.start+n.beats<=fromBeat)return;const start=base+Math.max(0,n.start-fromBeat)*sec;const dur=Math.max(.08,(n.start+n.beats-Math.max(n.start,fromBeat))*sec);tone(n.note,start,dur,"triangle",.27,false);});
    chords.forEach(c=>{if(c.start+4<=fromBeat)return;const start=base+Math.max(0,c.start-fromBeat)*sec;const dur=(c.start+4-Math.max(c.start,fromBeat))*sec;chordNotes[c.chord].forEach((note,i)=>tone(note,start,dur,"sine",i===0?.065:.045,false));});
    chords.forEach(c=>{for(const beat of [0,2]){const at=c.start+beat;if(at<fromBeat)continue;tone(roots[c.chord],base+(at-fromBeat)*sec,.19,"triangle",.18,true);}});
    for(let b=Math.floor(fromBeat/4);b<totalBars;b++){
      for(let beat=0;beat<4;beat++){const at=b*4+beat;if(at<fromBeat)continue;const t=base+(at-fromBeat)*sec;
        if(beat===0||beat===2)drum(t,"kick");
        if(beat===1||beat===3)drum(t,"snare");
        drum(t,"hat");
        if(beat%2===1)drum(t+sec*.5,"hat");
      }
    }
  }
  function currentBeat(){return Math.min(totalBeats,offset+(active?(audio.currentTime-startedAt)*tempo/60:0));}
  function timeText(s){s=Math.floor(s);return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");}
  function setState(state){playBtn.disabled=state==="playing";pauseBtn.disabled=state!=="playing";stopBtn.disabled=state==="ready";$("status").textContent=state==="playing"?"NOW PLAYING":state==="paused"?"PAUSED":"READY TO PLAY";visualizer.classList.toggle("playing",state==="playing");}
  function render(){
    const beat=currentBeat(),ratio=beat/totalBeats;
    $("progress").style.width=(ratio*100)+"%";
    $("timeLabel").textContent=timeText(beat*60/tempo)+" / "+timeText(totalBeats*60/tempo);
    const note=melody.find(n=>beat>=n.start&&beat<n.start+n.beats);
    if(note){$("currentNote").textContent=note.note;$("barCount").textContent="BAR "+String(note.bar).padStart(3,"0")+" / "+String(totalBars).padStart(3,"0");}
    const lyric=lyricSpans.find(x=>beat>=x.start&&beat<x.end);
    if(lyric){$("sectionTitle").textContent=sections[lyric.section].name;$("currentLyric").textContent=lyric.text;const next=lyricSpans[lyricSpans.indexOf(lyric)+1];$("lyricNext").textContent=next? "NEXT: "+next.text:"END OF SONG";document.querySelectorAll("#sectionList span").forEach((el,i)=>el.classList.toggle("active",i===lyric.section));}
    if(active&&beat>=totalBeats){finish();return;}if(active)raf=requestAnimationFrame(render);
  }
  function closeAudio(){if(audio)audio.close().catch(()=>{});audio=null;master=null;compressor=null;scheduled=false;}
  function resetDisplay(){ $("progress").style.width="0%";$("timeLabel").textContent="00:00 / "+timeText(totalBeats*60/tempo);$("currentNote").textContent="C4";$("barCount").textContent="BAR 001 / "+String(totalBars).padStart(3,"0");$("sectionTitle").textContent="Intro";$("currentLyric").textContent=lyricSpans[0].text;$("lyricNext").textContent="NEXT: "+lyricSpans[1].text;document.querySelectorAll("#sectionList span").forEach((el,i)=>el.classList.toggle("active",i===0));}
  function finish(){active=false;offset=totalBeats;cancelAnimationFrame(raf);closeAudio();setState("ready");$("progress").style.width="100%";$("timeLabel").textContent=timeText(totalBeats*60/tempo)+" / "+timeText(totalBeats*60/tempo);$("currentNote").textContent="C5";$("barCount").textContent="BAR "+String(totalBars).padStart(3,"0")+" / "+String(totalBars).padStart(3,"0");}
  async function play(){try{if(offset>=totalBeats){offset=0;resetDisplay();}ensureAudio();await audio.resume();if(audio.state!=="running")throw new Error("音声エンジンを起動できません。ページを再読み込みして再試行してください。");if(!scheduled){const t=audio.currentTime+.08;const osc=audio.createOscillator(),g=audio.createGain();osc.type="sine";osc.frequency.value=660;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.12,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.32);osc.connect(g);g.connect(master);osc.start(t);osc.stop(t+.34);schedule(offset,t+.02);scheduled=true;}startedAt=audio.currentTime;active=true;setState("playing");cancelAnimationFrame(raf);render();}catch(e){active=false;setState("ready");$("status").textContent="AUDIO ERROR: "+(e.message||"再生できません");console.error(e);}}
  async function pause(){if(!active)return;offset=currentBeat();active=false;cancelAnimationFrame(raf);if(audio)await audio.suspend();setState("paused");}
  function stop(){active=false;offset=0;cancelAnimationFrame(raf);closeAudio();setState("ready");resetDisplay();}
  playBtn.addEventListener("click",()=>{if(!active)play();});pauseBtn.addEventListener("click",pause);stopBtn.addEventListener("click",stop);
  tempoInput.addEventListener("input",()=>{const next=+tempoInput.value;if(active||scheduled)stop();tempo=next;$("tempoValue").textContent=tempo+" BPM";resetDisplay();});
  volumeInput.addEventListener("input",()=>{volume=+volumeInput.value/100;$("volumeValue").textContent=volumeInput.value+"%";if(master&&audio)master.gain.setTargetAtTime(volume,audio.currentTime,.025);});
  $("timeLabel").textContent="00:00 / "+timeText(totalBeats*60/tempo);
  $("tempoValue").textContent=tempo+" BPM";$("volumeValue").textContent="65%";
  resetDisplay();
})();