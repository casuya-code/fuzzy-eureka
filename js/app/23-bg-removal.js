/* Background removal (lazy AI Image Segmenter). Loads on-device only when user clicks Remove BG (AI). */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);

  let segmenter = null;
  let segmenterLoading = null;

  async function ensureSegmenter(){
    if(segmenter) return segmenter;
    if(segmenterLoading) return segmenterLoading;
    segmenterLoading = (async()=>{
      if(typeof flash === 'function') flash('Loading AI background segmenter...');
      const sources = [
        {
          base: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',
          model: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite'
        },
        {
          base: './js/vendor/mediapipe/wasm',
          model: './js/vendor/mediapipe/selfie_segmenter.tflite',
          local: true
        }
      ];
      let vision = null, fileset = null, modelAssetPath = null, lastErr = null;
      for(const src of sources){
        try{
          if(src.local){
            vision = await import('./js/vendor/mediapipe/vision_bundle.mjs');
            fileset = await vision.FilesetResolver.forVisionTasks(src.base);
            modelAssetPath = src.model;
          } else {
            vision = await import(src.base + '/vision_bundle.mjs');
            fileset = await vision.FilesetResolver.forVisionTasks(src.base + '/wasm');
            modelAssetPath = src.model;
          }
          if(vision && fileset) break;
        }catch(e){ lastErr = e; vision = null; fileset = null; }
      }
      if(!vision || !fileset) throw (lastErr || new Error('Could not load MediaPipe vision assets for background removal.'));
      
      const baseOpts = {
        baseOptions: {
          modelAssetPath: modelAssetPath,
          delegate: 'GPU'
        },
        runningMode: 'IMAGE',
        outputConfidenceMasks: true
      };
      try{
        segmenter = await vision.ImageSegmenter.createFromOptions(fileset, baseOpts);
      }catch(e){
        baseOpts.baseOptions.delegate = 'CPU';
        segmenter = await vision.ImageSegmenter.createFromOptions(fileset, baseOpts);
      }
      if(typeof flash === 'function') flash('AI segmenter ready');
      return segmenter;
    })();
    try{ return await segmenterLoading; }
    finally{ if(!segmenter) segmenterLoading = null; }
  }

  async function removeBgFromCanvas(sourceCanvas){
    if(!sourceCanvas) return null;
    const seg = await ensureSegmenter();
    if(!seg) throw new Error('Segmenter not available');

    const imgDataUrl = sourceCanvas.toDataURL('image/png');
    const img = await new Promise((res, rej)=>{
      const im = new Image();
      im.onload = ()=>res(im);
      im.onerror = rej;
      im.src = imgDataUrl;
    });

    const result = seg.segment(img);
    if(!result || !result.confidenceMasks || !result.confidenceMasks.length){
      throw new Error('No segmentation mask returned');
    }

    const mask = result.confidenceMasks[0];
    const floatArray = mask.getAsFloatArray ? mask.getAsFloatArray() : null;
    const mw = mask.width || img.naturalWidth || sourceCanvas.width;
    const mh = mask.height || img.naturalHeight || sourceCanvas.height;

    const outC = document.createElement('canvas');
    outC.width = sourceCanvas.width;
    outC.height = sourceCanvas.height;
    const ctx = outC.getContext('2d');
    ctx.drawImage(sourceCanvas, 0, 0);

    const imgData = ctx.getImageData(0, 0, outC.width, outC.height);
    const data = imgData.data;

    if(floatArray && floatArray.length === mw * mh){
      for(let y=0; y<outC.height; y++){
        for(let x=0; x<outC.width; x++){
          const mx = Math.min(mw - 1, Math.floor((x / outC.width) * mw));
          const my = Math.min(mh - 1, Math.floor((y / outC.height) * mh));
          const mIdx = my * mw + mx;
          const alphaVal = floatArray[mIdx];
          const pIdx = (y * outC.width + x) * 4 + 3;
          data[pIdx] = Math.round(data[pIdx] * alphaVal);
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    try{ if(mask.close) mask.close(); }catch(e){}
    return outC;
  }

  document.addEventListener('DOMContentLoaded', ()=>{
    const btnRef = $('bgRemoveRef');
    if(btnRef){
      btnRef.onclick = async()=>{
        if(window.__procBlock && window.__procBlock()) return;
        if(!window.REF){
          if(typeof flash === 'function') flash('No reference image loaded');
          return;
        }
        try{
          if(typeof flash === 'function') flash('Removing background from reference image...');
          const masked = await removeBgFromCanvas(window.REF);
          if(masked){
            window.REF = masked;
            if(typeof sync === 'function') sync();
            if(typeof save === 'function') save();
            if(typeof flash === 'function') flash('Background removed from reference image');
          }
        }catch(err){
          console.error(err);
          if(typeof flash === 'function') flash('Background removal failed: ' + (err.message || err));
        }
      };
    }

    const btnProp = $('bgRemoveProp');
    if(btnProp){
      btnProp.onclick = async()=>{
        if(window.__procBlock && window.__procBlock()) return;
        if(typeof PSEL === 'undefined' || PSEL < 0 || !window.PROPS || !window.PROPS[PSEL]){
          if(typeof flash === 'function') flash('Select a prop first');
          return;
        }
        try{
          if(typeof flash === 'function') flash('Removing background from prop...');
          const prop = window.PROPS[PSEL];
          const masked = await removeBgFromCanvas(prop.c);
          if(masked){
            prop.c = masked;
            if(typeof propUI === 'function') propUI();
            if(typeof render === 'function') render();
            if(typeof save === 'function') save();
            if(typeof flash === 'function') flash('Background removed from prop "' + prop.n + '"');
          }
        }catch(err){
          console.error(err);
          if(typeof flash === 'function') flash('Background removal failed: ' + (err.message || err));
        }
      };
    }
  });
})();
