import React from 'react';
import { Composition } from 'remotion';
import { Demo } from './Demo';
import { FPS, TOTAL } from './timeline';

export function Root() {
  return <Composition id="PrepDemo" component={Demo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />;
}
