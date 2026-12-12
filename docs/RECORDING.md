# Recording the film

There are two ways. The export is the better one: it cannot drop a frame.

## Export a video file

Needs Node 22, Google Chrome (the test build of Chromium has no H.264 encoder) and ffmpeg.

```
npm ci
npm run build
npm run export                                  # 1920 × 1080, 60 frames per second
npm run export -- --width 3840 --out out/morph-4k.mp4
npm run export -- --captions                    # adds a subtitle track that can be switched on
npm run export -- --from 122 --to 184           # one part only
```

If ffmpeg is not on the PATH, name it: `FFMPEG=/path/to/ffmpeg npm run export`.

The script opens the film in Chrome, draws frame *n* at time *n* / 60, encodes it at once, counts the encoded frames and stops with an error if one is missing. ffmpeg then joins the picture with the narration and the music (`--music 0.36` is the level used in the player). An `.srt` file with the captions is written next to the video.

On a laptop GPU the 1080p export takes roughly ten minutes. Without a GPU it works, slowly.

The drawing is deterministic: on one machine, the same time gives the same picture. Different GPUs may round colours differently.

## Record the screen

1. Open https://vlastimir0500.github.io/MORPH-Anime/?record in Chrome, on a 16:9 display. Add `&captions=0` for no captions, and `&size=1920` or `&size=3840` to fix the picture size.
2. Start the recorder, at 60 frames per second, with system sound.
3. Press *Play the film*. It goes fullscreen, hides every control and the pointer, and plays from the start.
4. Esc leaves the recording view.

Inside the player, the *Recording view* button or the R key does the same.

Every option together: `?record&captions=0&size=3840`.
