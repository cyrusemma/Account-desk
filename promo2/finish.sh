# Puts the finished videos together. Each shape is cut in 4 pieces made at the same time; the Short and the Instagram video share all but the ending.
P=/tmp/claude-0/s/341890383732/scratchpad/bv/bin/python; cd /home/user/account-desk-promo2; mkdir -p seg final; rm -f seg/*
run(){ $P comp.py $1 $2 $3 $4 seg/$5.mp4 || echo "FAILED $5"; }
n(){ python3 -c "import timeline as T;print(int(T.total('$1')*24))"; }
cut=1295
half(){ run $1 $2 0 324 $1-0 & run $1 $2 324 648 $1-1 & run $1 $2 648 972 $1-2 & run $1 $2 972 $cut $1-3 & wait; }
join(){ : > seg/$1.txt; for s in 0 1 2 3; do echo "file '$2-$s.mp4'" >> seg/$1.txt; done; echo "file '$1-end.mp4'" >> seg/$1.txt; ffmpeg -y -v error -f concat -safe 0 -i seg/$1.txt -i out/mix-$1.wav -c:v libx264 -preset medium -b:v 11M -maxrate 16M -bufsize 22M -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -af "loudnorm=I=-14:TP=-1:LRA=11,aresample=48000" -c:a aac -b:a 256k -movflags +faststart -shortest "final/$3.mp4"; }
half h youtube; half v short
run h youtube $cut $(n youtube) youtube-end & run v short $cut $(n short) short-end & run v instagram $cut $(n instagram) instagram-end & wait
join youtube h "Account Desk - YouTube"; join short v "Account Desk - YouTube Short"; join instagram v "Account Desk - Instagram"
echo FINISHED; ls -la final
