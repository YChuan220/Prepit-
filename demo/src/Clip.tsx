import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { ClipId, clipSegments } from './clips';
import { Demo } from './Demo';

/** A clip for slides: segments of the full video back to back, with its own soundtrack (scripts/audio.mjs). */
export function Clip({ id }: { id: ClipId }) {
  let at = 0;
  return (
    <AbsoluteFill>
      <Audio src={staticFile(`audio/${id}.wav`)} />
      {clipSegments(id).map(([a, z]) => {
        const from = at;
        at += z - a;
        return (
          <Sequence key={a} from={from} durationInFrames={z - a}>
            <Sequence from={-a}>
              <Demo audio={false} />
            </Sequence>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
