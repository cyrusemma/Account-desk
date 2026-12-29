import sherpa_onnx,glob,soundfile as sf
from scipy.signal import resample_poly
d='/home/user/dl/asr/sherpa-onnx-zipformer-gigaspeech-2023-12-12/'; g=lambda n:sorted(glob.glob(d+n+'*.onnx'))[0]
r=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=g('encoder'),decoder=g('decoder'),joiner=g('joiner'),tokens=d+'tokens.txt',num_threads=2)
x,sr=sf.read('mixn.wav'); x=resample_poly(x.mean(1),1,3).astype('float32')
import json
for n,l in json.load(open('tl.json'))['lines'].items():
    a,b=l['at']-.2,l['end']+.15; s=r.create_stream(); s.accept_waveform(16000,x[max(0,int(a*16000)):int(b*16000)]); r.decode_stream(s); print(n,s.result.text)
