import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { b } from './beat';
import { Demo } from './Demo';
import { TOTAL } from './timeline';

// The 2× versions: the picture at double speed from a given bar of the full video. The music is not sped up
// (scripts/audio.mjs builds each one's soundtrack at the song's own tempo, with the drop still on the flash).
export const FAST = {
  'prep-demo-fast': 0, // the whole video, ~40 s
  'features-fast': 8, // practice + plan + slogan, ~32 s
} as const;
export type FastId = keyof typeof FAST;

const SPEED = 2;
const fromFrame = (id: FastId) => Math.round(b(FAST[id] * 4));
export const fastLength = (id: FastId) => Math.ceil((TOTAL - fromFrame(id)) / SPEED);

export function Fast({ id }: { id: FastId }) {
  return (
    <AbsoluteFill>
      <Audio src={staticFile(`audio/${id}.wav`)} />
      <Sequence playbackRate={SPEED} trimBefore={fromFrame(id)}>
        <Demo audio={false} />
      </Sequence>
    </AbsoluteFill>
  );
}
