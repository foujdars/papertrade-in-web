"use client";
import { useSyncExternalStore } from 'react';
const QUERY='(max-width: 940px), (pointer: coarse)';
function subscribe(callback:()=>void){const media=window.matchMedia(QUERY);media.addEventListener('change',callback);return()=>media.removeEventListener('change',callback);}
export function useTouchChart(){return useSyncExternalStore(subscribe,()=>window.matchMedia(QUERY).matches,()=>true);}
