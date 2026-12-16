const shotStudio = (() => {
  const panel = $('ultraPanel'), button = $('ultraShots'), video = $('ultraVideo');
  const record = $('ultraRecord'), share = $('ultraShare'), status = $('ultraStatus');
  const surface = document.createElement('canvas');
  const ctx = surface.getContext('2d');
  let armed = false, active = null, clip = null, lastFrame = 0;
  const supported = !!(window.MediaRecorder && surface.captureStream);
  record.disabled = !supported;
  status.textContent = supported ? 'Record a shot to replay it here. Clips are silent and stay on this device.' : 'This browser cannot record canvas video.';
  button.onclick = () => {
    $('ultraRead').textContent = 'Green speed · Stimp ' + (8.5 / SURF.green.roll).toFixed(1) + ' ft. Blue indicates gentle slopes, yellow moderate and orange steep.';
    $('ultraFly').disabled = S.view !== '3d' || S.state !== 'aim' || S.coop || !S.hole.path || !!S.hole.targets || S.flyOn === false;
    panel.showModal();
  };
  panel.addEventListener('keydown', e => e.stopPropagation());
  panel.onclose = () => video.pause();
  $('ultraFly').onclick = () => { panel.close(); camFlyStart(S.hole); };
  record.onclick = () => {
    armed = !armed;
    button.textContent = armed ? '● Ready' : 'Replay';
    record.textContent = armed ? 'Cancel recording' : 'Record next shot';
    panel.close();
  };
  share.onclick = async () => {
    if (!clip) return;
    try {
      if (navigator.canShare?.({files:[clip]})) {
        await navigator.share({files:[clip],title:'Play Spin Golf Ultra'});
        return;
      }
    } catch (err) { if (err.name === 'AbortError') return; }
    const link = document.createElement('a');
    link.href = video.src; link.download = clip.name; link.click();
  };
  function frame() {
    if (!active || active.state !== 'recording' || performance.now()-lastFrame < 40) return;
    lastFrame = performance.now();
    try {
      ctx.fillStyle = '#173620';
      ctx.fillRect(0,0,surface.width,surface.height);
      if (S.view === '3d' && $('cv3').width) ctx.drawImage($('cv3'),0,0,surface.width,surface.height);
      ctx.drawImage($('cv'),0,0,surface.width,surface.height);
    } catch { stop(); }
  }
  function stop() {
    if (active?.state === 'recording') active.stop();
  }
  function start() {
    if (!armed || active) return;
    armed = false;
    record.textContent = 'Record next shot';
    record.disabled = true;
    const source = $('cv'), scale = Math.min(1,1280/source.width,720/source.height);
    surface.width = 2*Math.max(1,Math.round(source.width*scale/2));
    surface.height = 2*Math.max(1,Math.round(source.height*scale/2));
    let stream, timer;
    function release() {
      clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      active = null; record.disabled = false; button.textContent = 'Replay';
    }
    try {
      stream = surface.captureStream(24);
      const recorder = active = new MediaRecorder(stream,{videoBitsPerSecond:2500000});
      const chunks = [];
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        release();
        if (!chunks.length) { status.textContent = 'Recording failed. Try another browser.'; return; }
        const type = chunks[0].type || recorder.mimeType;
        clip = new File(chunks,'play-spin-golf.'+(type.includes('mp4')?'mp4':'webm'),{type});
        if (video.src) URL.revokeObjectURL(video.src);
        video.src = URL.createObjectURL(clip);
        video.hidden = share.hidden = false;
        status.textContent = 'Latest shot · Share or save this clip before leaving.';
      };
      recorder.start(); button.textContent = '● REC'; frame();
      timer = setTimeout(stop,18000);
    } catch { release(); status.textContent = 'Video recording unavailable on this device.'; }
  }
  return {frame,start,stop};
})();
