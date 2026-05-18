import { create } from 'zustand';

/**
 * "Immersive" reading: scripture chrome (bottom bar + tab bar + stack header) hidden while scrolling down.
 */
type ReaderChromeState = {
  immersion: boolean;
  setImmersion: (v: boolean) => void;
};

export const useReaderChromeStore = create<ReaderChromeState>((set) => ({
  immersion: false,
  setImmersion: (v) => set({ immersion: v }),
}));
