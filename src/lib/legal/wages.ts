import ump from "../../../data/wages/ump-2026.json" with { type: "json" };

export const UMP_SOURCE_URL = ump.url;

export type MinimumWage = { amount: number; place: string; label: string; url: string };

const ALIASES: Record<string, string> = {
  jakarta: "dki jakarta",
  dki: "dki jakarta",
  "daerah khusus jakarta": "dki jakarta",
  "dk jakarta": "dki jakarta",
  "daerah khusus ibukota jakarta": "dki jakarta",
  "jakarta raya": "dki jakarta",
  jogja: "di yogyakarta",
  jogjakarta: "di yogyakarta",
  "special region of yogyakarta": "di yogyakarta",
  "riau islands": "kepulauan riau",
  "bangka belitung islands": "kepulauan bangka belitung",
  "papua highlands": "papua pegunungan",
  "highland papua": "papua pegunungan",
  sumbar: "sumatera barat",
  yogyakarta: "di yogyakarta",
  "daerah istimewa yogyakarta": "di yogyakarta",
  diy: "di yogyakarta",
  "bangka belitung": "kepulauan bangka belitung",
  babel: "kepulauan bangka belitung",
  kepri: "kepulauan riau",
  ntb: "nusa tenggara barat",
  ntt: "nusa tenggara timur",
  jabar: "jawa barat",
  jateng: "jawa tengah",
  jatim: "jawa timur",
  sumut: "sumatera utara",
  sumsel: "sumatera selatan",
  sulsel: "sulawesi selatan",
  kaltim: "kalimantan timur",
};

const COMPASS: Record<string, string> = {
  north: "utara",
  south: "selatan",
  west: "barat",
  east: "timur",
  central: "tengah",
  southeast: "tenggara",
  southwest: "barat daya",
};

const ENGLISH_ISLANDS: Record<string, string> = { java: "jawa", celebes: "sulawesi" };

function fromEnglish(key: string): string {
  const [first, ...rest] = key.split(" ");
  const place = rest.map((word) => ENGLISH_ISLANDS[word] ?? word).join(" ");
  return COMPASS[first] && place ? `${place} ${COMPASS[first]}` : key;
}

export function provinceKey(name: string): string {
  const key = name
    .toLowerCase()
    .replace(/\bprov(?:insi|ince(?:\s+of)?|\.|\b)\s*/g, "")
    .replace(/\bkep\.\s*/g, "kepulauan ")
    .replace(/\bsumatra\b/g, "sumatera")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ALIASES[key] ?? ALIASES[fromEnglish(key)] ?? fromEnglish(key);
}

const BY_KEY = new Map(Object.entries(ump.provinces).map(([name, amount]) => [provinceKey(name), { name, amount }]));

const minimumWage = ({ name, amount }: { name: string; amount: number }): MinimumWage => ({
  amount,
  place: name,
  label: `${ump.kind} ${name} ${ump.year}`,
  url: ump.url,
});

export function minimumWageFor(province: string | null): MinimumWage | null {
  const found = province ? BY_KEY.get(provinceKey(province)) : undefined;
  return found ? minimumWage(found) : null;
}

export function lowestMinimumWage(): MinimumWage {
  return minimumWage([...BY_KEY.values()].reduce((low, next) => (next.amount < low.amount ? next : low)));
}
