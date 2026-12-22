'use strict';
// Dreaming's colours: the Clean look, with a white title bar and panels in light.

// Clean: neutral greys with a blue accent.
const CLEAN = {
  light: { bg: '#ffffff', page: '#ffffff', 'page-glow': '#ffffff', strip: '#f3f3f1', field: '#efefec', surface: '#ffffff',
    hover: '#f3f3f1', 'tab-hover': '#ebebe8', sel: '#ebebe8', pill: '#efefec', line: '#e7e7e3', 'on-bg': '#e8e8e5', 'on-fg': '#111111',
    fg: '#1f1f1e', 'tab-text': '#4a4a46', icon: '#3d3d3a', muted: '#6b6b66', faint: '#9a9a94', placeholder: '#9a9a94',
    'notice-bg': '#1f1f1e', 'scroll-thumb': '#cfcfcb', 'search-bg': '#ffffff', accent: '#2f6fec', primary: '#1f1f1e',
    'primary-hover': '#3a3a38', link: '#2457c5' },
  dark: { bg: '#1e1e1e', page: '#1e1e1e', 'page-glow': '#262626', strip: '#252525', field: '#2b2b2a', surface: '#252525',
    hover: '#30302f', 'tab-hover': '#30302f', sel: '#414140', pill: '#343433', line: '#3a3a38', 'on-bg': '#414140', 'on-fg': '#ffffff',
    fg: '#e9e9e7', 'tab-text': '#d4d4d1', icon: '#e9e9e7', muted: '#b1b1ac', faint: '#8d8d88', placeholder: '#8d8d88',
    'notice-bg': '#3a3a38', 'scroll-thumb': '#62625e', 'search-bg': '#2b2b2a', accent: '#7aa7ff', primary: '#e9e9e7',
    'primary-hover': '#ffffff', 'primary-ink': '#1e1e1e', link: '#9abfff' },
};
// Light: a white title bar and panels.
const LIGHT = { ...CLEAN.light, strip: '#ffffff' };

// { dark, vars: { '--bg': '#…', … }, page, bg }.
function palette(dark) {
  const colours = { ...(dark ? CLEAN.dark : LIGHT) };
  colours['primary-ink'] ||= '#ffffff';
  colours['notice-fg'] = dark ? colours.fg : '#ffffff';
  colours.danger = dark ? '#ff8a80' : '#b3261e';
  const vars = {};
  for (const [role, value] of Object.entries(colours)) vars['--' + role] = value;
  vars['--accent-soft'] = colours.accent + (dark ? '24' : '1f');
  vars['--accent-glow'] = colours.accent + (dark ? '40' : '00');
  vars['--focus-ring'] = `2px solid ${colours.accent}`;
  return { dark, vars, page: colours.page, bg: colours.bg };
}

// The CSS: light colours on :root, dark ones on :root.dark (renderer/look/colours.css).
function css() {
  const block = (sel, vars) => `${sel} {\n${Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n`;
  return block(':root', palette(false).vars) + block(':root.dark', palette(true).vars);
}

module.exports = { palette, css };
