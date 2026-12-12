export type SurfaceThemeId = "matte" | "linen" | "burlap" | "sage" | "teal" | "espresso";

export type SurfaceThemeOption = {
  id: SurfaceThemeId;
  label: string;
  tone: string;
  description: string;
  textureUrl: string | null;
  swatchHex: string;
  railDark?: boolean;
};

export const SURFACE_THEMES: SurfaceThemeOption[] = [
  {
    id: "linen",
    label: "Archival Linen",
    tone: "Paper Match",
    description: "Fine cream linen weave matched to Fieldwright's #F1F2EA drafting paper.",
    textureUrl: "/assets/aistudio/images_15_5589ab36.jpeg",
    swatchHex: "#e8e3cf",
  },
  {
    id: "burlap",
    label: "Warm Burlap",
    tone: "Parchment Earth",
    description: "Woven sandstone canvas matched to Fieldwright warm report plates.",
    textureUrl: "/assets/aistudio/coffeebackground_29773a2d.jpeg",
    swatchHex: "#c9b798",
  },
  {
    id: "sage",
    label: "Sage Field Cloth",
    tone: "Sage Green",
    description: "Botanical sage bookcloth rail paired with crisp translucent drafting cards.",
    textureUrl: "/assets/aistudio/images_10_3f9db08c.jpeg",
    swatchHex: "#556847",
    railDark: true,
  },
  {
    id: "teal",
    label: "Teal Survey Cloth",
    tone: "Survey Teal",
    description: "Deep slate-teal textile rail matching Fieldwright's spatial calibration ink.",
    textureUrl: "/assets/aistudio/download_2_8cfe3aee.jpeg",
    swatchHex: "#2a5d52",
    railDark: true,
  },
  {
    id: "espresso",
    label: "Espresso Folio",
    tone: "Dark Timber",
    description: "Bound walnut-espresso ledger cover rail with crisp light inspection cards.",
    textureUrl: "/assets/aistudio/images_11_8c40191f.jpeg",
    swatchHex: "#3a251b",
    railDark: true,
  },
  {
    id: "matte",
    label: "Matte Draft",
    tone: "Flat Minimal",
    description: "Pure untextured archival paper for zero-grain high-speed scanning.",
    textureUrl: null,
    swatchHex: "#f1f2ea",
  },
];

export function isValidSurfaceTheme(value: unknown): value is SurfaceThemeId {
  return SURFACE_THEMES.some((item) => item.id === value);
}

export function applySurfaceTheme(theme: SurfaceThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.surface = theme;
}
