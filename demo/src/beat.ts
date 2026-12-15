// The music grid. Everything in the video is timed in beats of the soundtrack ("What About Action?" by Diego Nava,
// Mixkit, measured at 121 BPM with its first downbeat at 0 s), so entrances and transitions land on the music.
export const FPS = 30;
export const BPM = 121;
/** Frames per beat (≈ 14.88 at 30 fps). A bar is 4 beats ≈ 1.98 s. */
export const FPB = (FPS * 60) / BPM;
/** Frame of beat n, counted from the start of the scene (scenes start on a bar). */
export const b = (n: number) => n * FPB;
