import sherpa_onnx,glob,soundfile as sf
from scipy.signal import resample_poly
d='/home/user/dl/asr/sherpa-onnx-zipformer-gigaspeech-2023-12-12/'; g=lambda n:sorted(glob.glob(d+n+'*.onnx'))[0]
r=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=g('encoder'),decoder=g('decoder'),joiner=g('joiner'),tokens=d+'tokens.txt',num_threads=2)
x,sr=sf.read('mixn.wav'); x=resample_poly(x.mean(1),1,3).astype('float32')
for a,b in((0,3.8),(3.8,7.4),(7.5,13),(13,16.6),(17,21),(21.4,23.8),(24.4,29)): s=r.create_stream(); s.accept_waveform(16000,x[int(a*16000):int(b*16000)]); r.decode_stream(s); print(a,s.result.text)
