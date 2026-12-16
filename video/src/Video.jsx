// De hele video: scènes op de maat van de muziek.
import React from 'react';
import { AbsoluteFill, Html5Audio, Sequence, staticFile } from 'remotion';
import { BAR_FRAMES, SCENES, START } from './timeline.js';
import { CutFlash } from './ui.jsx';
import { Attack, Defense, Hook, Intro, Overview } from './scenes-a.jsx';
import { Access, Arsenal, Cta, MapScene, Promises } from './scenes-b.jsx';
import { DiscordScene } from './discord.jsx';

const PARTS = {
  intro: Intro, hook: Hook, overview: Overview, defense: Defense, attack: Attack,
  map: MapScene, arsenal: Arsenal, access: Access, discord: DiscordScene, promises: Promises, cta: Cta
};

export function Video({ lang }) {
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Html5Audio src={staticFile('music.wav')} />
      {SCENES.map(([id, bars]) => {
        const Part = PARTS[id];
        return (
          <Sequence key={id} name={id} from={START[id] * BAR_FRAMES} durationInFrames={bars * BAR_FRAMES}>
            <Part lang={lang} dur={bars * BAR_FRAMES} />
            {id !== 'intro' && <CutFlash strength={id === 'cta' || id === 'hook' || id === 'discord' || id === 'arsenal' ? 0.75 : 0.45} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
