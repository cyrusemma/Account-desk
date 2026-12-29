# The 1.10 ad (29 seconds, tall and wide)

1. `voice/say.py` speaks the lines. `prep.py` works out when each word is said.
2. `cap.js` takes pictures of the real app with made-up accounts and chats.
3. `ad.html` draws any moment of the ad: `renderAt(seconds)`. Add `?wide` for the wide one.
4. `sound.py` makes the music and effects on the same times.
5. `render.js tall video` saves every frame, then ffmpeg joins them with the sound.

Not kept here: `palm.jpg`, a personal photo used as the desktop picture, and the finished videos that show it.
