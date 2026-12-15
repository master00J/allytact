import React from 'react';
import { Composition } from 'remotion';
import { Video } from './Video.jsx';
import { BARS, BAR_FRAMES, FPS } from './timeline.js';

export function Root() {
  return (
    <>
      {['en', 'nl'].map(lang => (
        <Composition key={lang} id={'Allytact-' + lang} component={Video} width={1920} height={1080} fps={FPS} durationInFrames={BARS * BAR_FRAMES} defaultProps={{ lang }} />
      ))}
    </>
  );
}
