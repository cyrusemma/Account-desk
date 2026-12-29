// The app's own icon: the little one from the sidebar, looking over a desk. Drawn from code, so it can wear any colour.
// look: open, blink, left or right. small: fewer details, for sizes where they would only be mud.
function portrait(color = '#ffd23f', { look = 'open', small = false } = {}) {
  const mix = (p, b) => `color-mix(in oklab,${color} ${p}%,${b})`, d = { left: -10, right: 10 }[look] || 0;
  const eyes = [88, 168].map(x => look === 'blink' ? `<path d="M${x - 22} 128q22 16 44 0" stroke="#17130f" stroke-width="${small ? 16 : 13}" stroke-linecap="round" fill="none"/>`
    : `<ellipse cx="${x + d}" cy="126" rx="${small ? 25 : 22}" ry="${small ? 33 : 31}" fill="#17130f"/><circle cx="${x + d * 1.4 + 8}" cy="113" r="${small ? 11 : 9}" fill="#fff"/>`).join('');
  return `<svg width="256" height="256" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x2=".3" y2="1"><stop stop-color="#3f74ff"/><stop offset="1" stop-color="#0c1c66"/></linearGradient><radialGradient id="b" cx=".36" cy=".12" r="1"><stop stop-color="${mix(45, '#fff')}"/><stop offset=".45" stop-color="${color}"/><stop offset="1" stop-color="${mix(80, '#3a1a0a')}"/></radialGradient><linearGradient id="d" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e6e0d8"/></linearGradient><clipPath id="c"><rect x="8" y="8" width="240" height="240" rx="58"/></clipPath></defs>
<g clip-path="url(#c)"><path d="M0 0h256v192H0z" fill="url(#g)"/><path d="M0 0h256v60Q128 110 0 70Z" fill="#fff" opacity=".15"/>
<path d="M128 42c-66 0-98 40-100 110v40h200v-40c-2-70-34-110-100-110Z" fill="url(#b)"/><path d="M58 104c10-32 36-46 70-46 26 0 46 8 58 24-34-10-86-10-128 22Z" fill="#fff" opacity=".5"/>${eyes}
<path d="M0 182h256v10H0z" opacity=".22"/><path d="M0 190h256v66H0z" fill="url(#d)"/>${small ? '' : `<rect x="46" y="173" width="48" height="36" rx="18" fill="url(#b)"/><rect x="162" y="173" width="48" height="36" rx="18" fill="url(#b)"/>${['#ffb800', '#2f9bff', '#ff5a45', '#9a5cff'].map((k, i) => `<rect x="${58 + i * 37}" y="222" width="28" height="12" rx="6" fill="${k}"/>`).join('')}`}</g></svg>`;
}
if (typeof module === 'object') module.exports = { portrait };
