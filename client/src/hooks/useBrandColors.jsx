import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { luma, normalizeHex, readableOn, textOn } from "../lib/brandColors";

/**
 * Paints the app in the tenant's own ISC branding colours.
 *
 * ISC's branding config carries actionButtonColor / activeLinkColor, which
 * are exactly the two roles the app's blue family already plays (primary
 * buttons, and links/active state), plus navigationColor (the nav's brand
 * band) and a dark-mode version of each. Rather than touch the ~660 call
 * sites, index.css repoints the blue utility classes at the --brand-*
 * variables this sets. Hover/pressed shades, tints and borders are derived
 * from them in CSS, as are any dark-mode colours the tenant left unset.
 *
 * Deliberately NOT branded: violet, emerald, amber, red. Those carry meaning
 * (role mining, success, warning, danger) rather than identity, and
 * recolouring them to a tenant's brand would lose the distinction.
 *
 * With no branding, an unreadable value, or a failed call, the variables are
 * left alone and the stylesheet's own blue defaults stand — so this can only
 * ever add colour, never break the app's.
 */

// A near-white or near-black "brand" colour would make primary buttons and
// links unreadable against the app's own white/dark surfaces. ISC lets a
// tenant pick either, so anything without enough contrast to sit on BOTH is
// rejected in favour of the default rather than rendered invisible.
export function usableBrandColor(hex) {
  const l = luma(hex);
  // Tuned to reject white/near-white (invisible on white surfaces) and pure
  // black (indistinguishable from body text), keeping everything a real
  // brand would plausibly use.
  return l != null && l > 24 && l < 218 ? normalizeHex(hex) : null;
}

// The CSS variables applyBrandColors sets on <html>; index.css derives every
// branded shade from them and falls back to its own defaults for any unset.
const BRAND_VARS = [
  "--brand-action", "--brand-on-action", "--brand-link", "--brand-nav", "--brand-on-nav",
  "--brand-action-dark", "--brand-on-action-dark", "--brand-link-dark", "--brand-nav-dark", "--brand-on-nav-dark",
];

/**
 * The --brand-* values for ISC's six branding colours. Button fills get a
 * text colour that reads on them (dark on a yellow, white on a navy), link
 * colours are darkened (or, for dark mode, lightened) until they read as
 * text, and a missing dark-mode colour is left to the stylesheet, which
 * derives it from the light one.
 */
export function brandColorVars(colors) {
  const action = usableBrandColor(colors?.action);
  // A tenant that set only one of the two gets it applied to both, rather
  // than a half-branded palette.
  const link = usableBrandColor(colors?.link) || action;
  const primary = action || link;
  // The navigation colour is a fill with its own text colour, so black or
  // white are fine there.
  const nav = normalizeHex(colors?.navigation);
  const darkAction = usableBrandColor(colors?.darkAction);
  const darkLink = usableBrandColor(colors?.darkLink) || darkAction;
  const darkNav = normalizeHex(colors?.darkNavigation);
  const vars = {
    "--brand-action": primary,
    "--brand-on-action": primary && textOn(primary),
    "--brand-link": (link || primary) && readableOn(link || primary, "light"),
    "--brand-nav": nav,
    "--brand-on-nav": nav && textOn(nav),
    "--brand-action-dark": darkAction,
    "--brand-on-action-dark": darkAction && textOn(darkAction),
    "--brand-link-dark": darkLink && readableOn(darkLink, "dark"),
    "--brand-nav-dark": darkNav,
    "--brand-on-nav-dark": darkNav && textOn(darkNav),
  };
  return Object.fromEntries(BRAND_VARS.map((k) => [k, vars[k] || null]));
}

export function applyBrandColors(colors) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(brandColorVars(colors))) {
    if (value) root.style.setProperty(name, value);
    else root.style.removeProperty(name);
  }
}

// The tenant's branding (name, product name, colours), shared by the colour
// hook below and the nav's brand band.
export function useBranding() {
  const { session } = useAuth();
  const { data } = useQuery({
    queryKey: ["branding"],
    queryFn: () => import("../lib/sailpoint").then((m) => m.getBranding()),
    enabled: !!session?.tenant,
    staleTime: 10 * 60 * 1000,
  });
  return data;
}

export function useBrandColors() {
  const { session } = useAuth();
  const data = useBranding();

  useEffect(() => {
    applyBrandColors(data?.colors);
  }, [data?.colors]);

  // Signing out of a branded tenant must not leave its colours behind for
  // the next one.
  useEffect(() => {
    if (session?.tenant) return undefined;
    applyBrandColors(null);
    return undefined;
  }, [session?.tenant]);
}
