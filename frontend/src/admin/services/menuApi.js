// The menu is owned by the storefront backend (/api/menu/): it carries customizations,
// veg / non-veg flags and verified prices. The admin screens read it from there.
const luxBase = import.meta.env.VITE_LUX_API_URL
  || (import.meta.env.DEV ? 'http://127.0.0.1:8000/api/' : '/api/');

export async function listLuxMenu() {
  const res = await fetch(new URL('menu/', luxBase));
  if (!res.ok) throw new Error(`Menu request failed (${res.status}).`);
  const items = await res.json();
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    emoji: item.emoji,
    price: Number(item.basePrice),
    available: Boolean(item.isAvailable),
    type: item.isVeg ? 'Veg' : 'Non-Veg',
  }));
}
