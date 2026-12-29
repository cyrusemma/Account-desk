# The story ad (74 seconds, tall and wide)

Every feature gets two scenes: the problem first, in grey, then "So now", in colour.

1. `voice/say.py` speaks the lines, and `voice/ram.py` redoes the one with the word RAM. `prep.py` times every word.
2. `cap2.js`, `cap3.js` and `../promo3/cap.js` take pictures of the real app with made-up accounts and chats.
3. `ad.html` is a list of scenes. Each `scene(...)` starts from a spoken line, so new words move the picture too.
4. `sound.py` keeps the music quiet in the problems and brings the beat in on every "So now".
5. `render.js tall video 0 2` and `1 2` save the frames in two halves. ffmpeg joins them with the sound.

Not kept here: `palm.jpg` and `hoop.jpg`, personal photos used as desktop pictures, and the finished videos that show them.
