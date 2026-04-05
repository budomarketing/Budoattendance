import { useEffect, useMemo } from "react";
import { useStore } from "@/lib/store";

function hexToHSL(hex: string): { h: number; s: number; l: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function getContrastColor(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return "#ffffff";
  const r = parseInt(result[1], 16);
  const g = parseInt(result[2], 16);
  const b = parseInt(result[3], 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? "#000000" : "#ffffff";
}

export function applyBrandingToDOM(branding: {
  primary: string;
  accent: string;
  sidebarStyle: "dark" | "light";
  primaryContrast: string;
  accentContrast: string;
  primaryHSL: { h: number; s: number; l: number } | null;
  accentHSL: { h: number; s: number; l: number } | null;
}) {
  const root = document.documentElement;

  root.style.setProperty("--primary-color", branding.primary);
  root.style.setProperty("--accent-color", branding.accent);
  root.style.setProperty("--brand-primary", branding.primary);
  root.style.setProperty("--brand-accent", branding.accent);
  root.style.setProperty("--brand-primary-contrast", branding.primaryContrast);
  root.style.setProperty("--brand-accent-contrast", branding.accentContrast);
  root.style.setProperty("--button-primary", branding.primary);
  root.style.setProperty("--button-primary-text", branding.primaryContrast);

  if (branding.primaryHSL) {
    root.style.setProperty("--brand-primary-h", String(branding.primaryHSL.h));
    root.style.setProperty("--brand-primary-s", branding.primaryHSL.s + "%");
    root.style.setProperty("--brand-primary-l", branding.primaryHSL.l + "%");
  }
  if (branding.accentHSL) {
    root.style.setProperty("--brand-accent-h", String(branding.accentHSL.h));
    root.style.setProperty("--brand-accent-s", branding.accentHSL.s + "%");
    root.style.setProperty("--brand-accent-l", branding.accentHSL.l + "%");
  }

  root.style.setProperty("--sidebar-style", branding.sidebarStyle);

  if (branding.sidebarStyle === "light") {
    root.style.setProperty("--sidebar-bg", "#F8FAFC");
    root.style.setProperty("--sidebar-text", "#334155");
    root.style.setProperty("--sidebar-muted", "#94A3B8");
    root.style.setProperty("--sidebar-text-muted", "#94A3B8");
    root.style.setProperty("--sidebar-border", "rgba(0,0,0,0.08)");
    root.style.setProperty("--sidebar-hover", "rgba(0,0,0,0.04)");
    root.style.setProperty("--sidebar-active-bg", "rgba(0,0,0,0.06)");
    root.style.setProperty("--sidebar-active", "rgba(0,0,0,0.06)");
  } else {
    root.style.setProperty("--sidebar-bg", "#0F172A");
    root.style.setProperty("--sidebar-text", "#CBD5E1");
    root.style.setProperty("--sidebar-muted", "#64748B");
    root.style.setProperty("--sidebar-text-muted", "#64748B");
    root.style.setProperty("--sidebar-border", "rgba(255,255,255,0.06)");
    root.style.setProperty("--sidebar-hover", "rgba(255,255,255,0.04)");
    root.style.setProperty("--sidebar-active-bg", "rgba(255,255,255,0.08)");
    root.style.setProperty("--sidebar-active", "rgba(255,255,255,0.08)");
  }
}

export function useBranding() {
  const { schoolProfile, brandingPreview } = useStore();

  const branding = useMemo(() => {
    const primary = brandingPreview?.primaryColor || schoolProfile.primaryColor || "#dc2626";
    const accent = brandingPreview?.accentColor || schoolProfile.accentColor || "#E11D48";
    const sidebarStyle = (brandingPreview?.sidebarStyle || schoolProfile.sidebarStyle || "dark") as "dark" | "light";
    const logoUrl = brandingPreview !== null && brandingPreview.logoUrl !== undefined
      ? brandingPreview.logoUrl
      : (schoolProfile.logoUrl || null);
    const schoolName = brandingPreview?.schoolName || schoolProfile.schoolName || "";

    const primaryHSL = hexToHSL(primary);
    const accentHSL = hexToHSL(accent);

    return {
      primary,
      accent,
      sidebarStyle,
      logoUrl,
      schoolName,
      primaryHSL,
      accentHSL,
      primaryContrast: getContrastColor(primary),
      accentContrast: getContrastColor(accent),
    };
  }, [schoolProfile.primaryColor, schoolProfile.accentColor, schoolProfile.sidebarStyle, schoolProfile.logoUrl, schoolProfile.schoolName,
      brandingPreview]);

  useEffect(() => {
    applyBrandingToDOM(branding);
  }, [branding]);

  return branding;
}

export { hexToHSL, getContrastColor };
