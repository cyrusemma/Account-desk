// Turns sound into words. It runs as a process of its own, so the memory is given back when it closes.
let ears = null;
process.parentPort.on('message', ({ data: { dir, id, sound } }) => {
  if (dir) {
    const f = n => dir.replace(/\\/g, '/') + '/' + n;
    ears = require('sherpa-onnx').createOfflineRecognizer({ modelConfig: { moonshine: { preprocessor: f('preprocess.onnx'), encoder: f('encode.int8.onnx'), uncachedDecoder: f('uncached_decode.int8.onnx'), cachedDecoder: f('cached_decode.int8.onnx') }, tokens: f('tokens.txt'), numThreads: 1, debug: 0 } });
    return;
  }
  let text = null;
  try { const s = ears.createStream(); s.acceptWaveform(16000, sound); ears.decode(s); text = ears.getResult(s).text; s.free?.(); } catch (e) { console.error(e); }
  process.parentPort.postMessage({ id, text });
});
