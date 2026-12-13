(() => {
  // 16-bar original guide melody. Each note is [pitch, duration in beats].
  // The pitch collection stays within C major.
  const bars = [
    [["E4",1],["G4",1],["A4",1],["G4",1]],
    [["E4",0.5],["D4",0.5],["C4",1],["D4",1],["E4",1]],
    [["G4",1],["A4",1],["C5",1],["B4",1]],
    [["A4",2],["G4",1],["E4",1]],
    [["E4",1],["G4",1],["A4",1],["C5",1]],
    [["B4",0.5],["A4",0.5],["G4",1],["E4",1],["G4",1]],
    [["A4",1],["C5",1],["D5",1],["C5",1]],
    [["B4",2],["G4",1],["E4",1]],
    [["C5",1],["C5",1],["B4",1],["A4",1]],
    [["G4",1],["A4",1],["G4",1],["E4",1]],
    [["G4",1],["A4",1],["C5",1],["D5",1]],
    [["E5",2],["D5",1],["C5",1]],
    [["C5",1],["D5",1],["C5",1],["A4",1]],
    [["G4",1],["A4",1],["G4",1],["E4",1]],
    [["D4",1],["E4",1],["G4",1],["A4",1]],
    [["C5",4]]
  ];
  const melody = [];
  let beatCursor = 0;
  bars.forEach((bar, barIndex) => {
    bar.forEach(([note, beats]) => {
      melody.push({ note, beats, start: beatCursor, bar: barIndex + 1 });
      beatCursor += beats;
    });
  });
  const totalBeats = 64;

  const $ = (id) => document.getElementById(id);
  const playBtn = $("playBtn"), pauseBtn = $("pauseBtn"), stopBtn = $("stopBtn");
  const tempoInput = $("tempo"), volumeInput = $("volume");
  const visualizer = $("visualizer");
  let audio = null, master = null, startedAt = 0, offset = 0, raf = 0, active = false;
  let tempo = 120, volume = 0.65;
  const semitones = {C:0,"C#":1,D:2,"D#":3,E:4,F:5,"F#":6,G:7,"G#":8,A:9,"A#":10,B:11};

  function frequency(note) {
    const match = note.match(/^([A-G]#?)([0-8])$/);
    const midi = (Number(match[2]) + 1) * 12 + semitones[match[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  function ensureAudio() {
    if (!audio) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error("このブラウザはWeb Audio APIに対応していません。");
      audio = new AudioContext();
      master = audio.createGain();
      master.gain.value = volume;
      master.connect(audio.destination);
    }
  }
  function schedule(fromBeat, toBeat, baseTime) {
    melody.forEach((item) => {
      const endBeat = item.start + item.beats;
      if (item.start < fromBeat || item.start >= toBeat) return;
      const startTime = baseTime + (item.start - fromBeat) * 60 / tempo;
      const duration = item.beats * 60 / tempo;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(frequency(item.note), startTime);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.24, startTime + 0.025);
      gain.gain.setValueAtTime(0.19, Math.max(startTime + 0.03, startTime + duration - 0.055));
      gain.gain.linearRampToValueAtTime(0.0001, startTime + duration);
      osc.connect(gain); gain.connect(master);
      osc.start(startTime); osc.stop(startTime + duration + 0.015);
    });
  }
  function currentBeat() {
    return Math.min(totalBeats, offset + (active ? (audio.currentTime - startedAt) * tempo / 60 : 0));
  }
  function render() {
    const beat = currentBeat();
    const fraction = beat / totalBeats;
    $("progress").style.width = (fraction * 100) + "%";
    const seconds = beat * 60 / tempo;
    $("timeLabel").textContent = formatTime(seconds) + " / " + formatTime(totalBeats * 60 / tempo);
    const item = melody.find(n => beat >= n.start && beat < n.start + n.beats);
    if (item && active) {
      $("currentNote").textContent = item.note;
      $("barCount").textContent = "BAR " + String(item.bar).padStart(2,"0") + " / 16";
    }
    if (active && beat >= totalBeats) { finish(); return; }
    if (active) raf = requestAnimationFrame(render);
  }
  function formatTime(seconds) {
    const s = Math.floor(seconds);
    return String(Math.floor(s / 60)).padStart(2,"0") + ":" + String(s % 60).padStart(2,"0");
  }
  function setButtons(state) {
    playBtn.disabled = state === "playing";
    pauseBtn.disabled = state !== "playing";
    stopBtn.disabled = state === "ready";
    $("status").textContent = state === "playing" ? "NOW PLAYING" : state === "paused" ? "PAUSED" : "READY TO PLAY";
    visualizer.classList.toggle("playing", state === "playing");
  }
  function finish() {
    active = false; offset = 0; cancelAnimationFrame(raf);
    setButtons("ready");
    $("progress").style.width = "100%";
    $("currentNote").textContent = "C";
    $("barCount").textContent = "BAR 16 / 16";
  }
  async function play() {
    try {
      ensureAudio();
      await audio.resume();
      if (offset >= totalBeats) offset = 0;
      startedAt = audio.currentTime;
      active = true;
      schedule(offset, totalBeats, startedAt + 0.04);
      setButtons("playing");
      cancelAnimationFrame(raf); render();
    } catch (error) {
      $("status").textContent = error.message || "AUDIO ERROR";
    }
  }
  function pause() {
    if (!active) return;
    offset = currentBeat(); active = false;
    cancelAnimationFrame(raf); setButtons("paused");
  }
  function stop() {
    active = false; offset = 0; cancelAnimationFrame(raf);
    setButtons("ready");
    $("progress").style.width = "0%";
    $("timeLabel").textContent = "00:00 / " + formatTime(totalBeats * 60 / tempo);
    $("currentNote").textContent = "C";
    $("barCount").textContent = "BAR 01 / 16";
  }
  playBtn.addEventListener("click", () => {
    if (active) return;
    if (offset > 0) { play(); return; }
    play();
  });
  pauseBtn.addEventListener("click", pause);
  stopBtn.addEventListener("click", stop);
  tempoInput.addEventListener("input", () => {
    // Tempo changes apply immediately when stopped or paused; while playing, restart from the current phrase.
    const nextTempo = Number(tempoInput.value);
    if (active) {
      const beat = currentBeat();
      active = false; cancelAnimationFrame(raf); offset = beat;
    }
    tempo = nextTempo;
    $("tempoValue").textContent = tempo + " BPM";
    $("timeLabel").textContent = formatTime(currentBeat() * 60 / tempo) + " / " + formatTime(totalBeats * 60 / tempo);
    if (offset > 0) setButtons("paused");
  });
  volumeInput.addEventListener("input", () => {
    volume = Number(volumeInput.value) / 100;
    $("volumeValue").textContent = volumeInput.value + "%";
    if (master && audio) master.gain.setTargetAtTime(volume, audio.currentTime, 0.025);
  });
  $("timeLabel").textContent = "00:00 / " + formatTime(totalBeats * 60 / tempo);
})();