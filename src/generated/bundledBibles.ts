export type BundledBibleAsset = {
  id: string;
  filename: string;
  asset: number;
  label?: string;
  fingerprint?: string;
  languageGuess?: {
    code: string;
    name?: string;
  };
};

declare const require: (path: string) => number;

export const bundledBibleAssets: readonly BundledBibleAsset[] = [
  {
    id: "xsu-xsu_tji",
    filename: "xsu-xsu_tji.zip",
    label: "Tiosö japalowi itö tosokama",
    fingerprint: "7aacf0077e409f368042e99e17f2ef167ea6690c53cc5cc7321419dffee766c2",
    languageGuess: {
      code: "xsu",
      name: "Sanumá",
    },
    asset: require("../../assets/bundled-bibles/xsu-xsu_tji.zip"),
  },
];
