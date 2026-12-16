import React from 'react';
import { Composition } from 'remotion';
import { Clip } from './Clip';
import { CLIPS, ClipId, clipLength } from './clips';
import { Demo } from './Demo';
import { FAST, Fast, FastId, fastLength } from './Fast';
import { FPS, TOTAL } from './timeline';

export function Root() {
  return (
    <>
      <Composition id="PrepDemo" component={Demo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
      {(Object.keys(CLIPS) as ClipId[]).map((id) => (
        <Composition key={id} id={id} component={() => <Clip id={id} />} durationInFrames={clipLength(id)} fps={FPS} width={1920} height={1080} />
      ))}
      {(Object.keys(FAST) as FastId[]).map((id) => (
        <Composition key={id} id={id} component={() => <Fast id={id} />} durationInFrames={fastLength(id)} fps={FPS} width={1920} height={1080} />
      ))}
    </>
  );
}
