import React from 'react';
import { Composition } from 'remotion';
import { Promo } from './Promo.jsx';
import { FPS, TOTAL_FRAMES } from './theme.js';

export const RemotionRoot = () => (
  <Composition
    id="Promo"
    component={Promo}
    durationInFrames={TOTAL_FRAMES}
    fps={FPS}
    width={1920}
    height={1080}
  />
);
