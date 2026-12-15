import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { Ending } from './scenes/Ending';
import { Formats } from './scenes/Formats';
import { Opening } from './scenes/Opening';
import { PlanAct } from './scenes/PlanAct';
import { RoomAct } from './scenes/RoomAct';
import { C, loadFonts } from './theme';
import { SCENES, SceneId, START } from './timeline';

loadFonts();

const VIEW: Record<SceneId, React.FC> = {
  opening: Opening,
  room: RoomAct,
  formats: Formats,
  plan: PlanAct,
  ending: Ending,
};

export function Demo() {
  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {SCENES.map((s) => {
        const View = VIEW[s.id];
        return (
          <Sequence key={s.id} from={START[s.id]} durationInFrames={s.frames} name={s.id}>
            <AbsoluteFill style={{ overflow: 'hidden' }}>
              <View />
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
