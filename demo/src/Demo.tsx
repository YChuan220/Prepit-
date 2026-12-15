import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { Ending } from './scenes/Ending';
import { Formats } from './scenes/Formats';
import { Opening } from './scenes/Opening';
import { PlanAct } from './scenes/PlanAct';
import { RoomAct } from './scenes/RoomAct';
import { C, loadFonts } from './theme';
import { SCENES, SceneId } from './timeline';

loadFonts();

const VIEW: Record<SceneId, React.FC> = {
  opening: Opening,
  room: RoomAct,
  formats: Formats,
  plan: PlanAct,
  ending: Ending,
};

export function Demo({ audio = true }: { audio?: boolean }) {
  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {/* music + sound effects, cut and mixed on the beat grid by scripts/audio.mjs */}
      {audio && <Audio src={staticFile('audio/mix.wav')} />}
      {SCENES.map((s) => {
        const View = VIEW[s.id];
        return (
          <Sequence key={s.id} from={s.start} durationInFrames={s.frames} name={s.id}>
            <AbsoluteFill style={{ overflow: 'hidden' }}>
              <View />
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
