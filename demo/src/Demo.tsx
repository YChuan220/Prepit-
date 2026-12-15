import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { SceneShell } from './components';
import { Brand } from './scenes/Brand';
import { Interview } from './scenes/Interview';
import { Pains } from './scenes/Pains';
import { Plan } from './scenes/Plan';
import { Prepared } from './scenes/Prepared';
import { Privacy } from './scenes/Privacy';
import { Result } from './scenes/Result';
import { Room } from './scenes/Room';
import { C, loadFonts } from './theme';
import { SCENES, SceneId, START } from './timeline';

loadFonts();

const VIEW: Record<SceneId, React.FC> = {
  prepared: Prepared,
  interview: Interview,
  pains: Pains,
  brand: () => <Brand />,
  room: Room,
  privacy: Privacy,
  result: Result,
  plan: Plan,
  cta: () => <Brand cta tagline="Practice before it matters." />,
};

export function Demo() {
  return (
    <AbsoluteFill style={{ background: C.ground }}>
      {SCENES.map((s) => {
        const View = VIEW[s.id];
        return (
          <Sequence key={s.id} from={START[s.id]} durationInFrames={s.frames} name={s.id}>
            <SceneShell frames={s.frames}>
              <View />
            </SceneShell>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
