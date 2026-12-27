import sys,subprocess,glob,numpy as np,sherpa_onnx
d='/home/user/dl/asr/sherpa-onnx-zipformer-gigaspeech-2023-12-12/'; g=lambda p:sorted(glob.glob(d+p))[-1]
r=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=g('encoder*'),decoder=g('decoder*'),joiner=g('joiner*'),tokens=d+'tokens.txt',num_threads=1)
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',sys.argv[1],'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32); o=[]
for a,b in((0,11.7),(11.4,16.3),(16.3,26.2),(26.2,38.2),(38.2,47.2),(47.2,60)):
    s=r.create_stream(); s.accept_waveform(16000,x[int(a*16000):int(b*16000)]); r.decode_stream(s); o.append(s.result.text)
print(sys.argv[1],'\n'.join(o))
