import type {Obstacle} from './breach-core.ts';
import {coverHeight} from './breach-cover-height.ts';
/** Shared, game-unit limits for fitting the visible rig onto a cover top. */
export const REST_GRIP_HEIGHT=2.6;
export const REST_PULLBACK=3.2;
export const REST_SHOULDER_REACH=1.2;
const REST_OUTBOARD=1.2;
export const restShoulderOffset=(offset:number,weight:number)=>Math.min(3.2,offset+REST_OUTBOARD*weight);
/** Geometry is part of this support identity: moved props cannot retain contact. */
export const coverRestSurfaceKey=(o:Obstacle,i:number)=>JSON.stringify([o.id??i,o.x,o.y,o.w,o.h,coverHeight(o)]);
