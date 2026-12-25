const LIGNES = ["あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの", "はひふへほ", "まみむめも", "や　ゆ　よ", "らりるれろ", "わ　　　を", "ん"];
const ROMAJI = "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n".split(" ");
let n = 0;
/** 46 signes de base, vides compris pour garder le tableau aligné. */
export const HIRAGANA = LIGNES.flatMap((l) => [...l.padEnd(5, "　")].map((k) => (k === "　" ? null : { k, r: ROMAJI[n++] })));
export const KATAKANA = HIRAGANA.map((x) => x && { k: String.fromCharCode(x.k.charCodeAt(0) + 0x60), r: x.r });
export const ETAPES = [
  { id: "hiragana", nom: "Hiragana", but: 46, unite: "signes" },
  { id: "katakana", nom: "Katakana", but: 46, unite: "signes" },
  { id: "mots", nom: "Premiers mots", but: 100, unite: "mots", aide: "Compte les mots que tu reconnais sans aide." },
  { id: "phrases", nom: "Phrases utiles en voyage", but: 30, unite: "phrases", aide: "Se présenter, commander, demander son chemin, payer, remercier…" },
  { id: "n5", nom: "Niveau JLPT N5", but: 100, unite: "%", aide: "Estime ton avancée avec ton manuel ou un test blanc." },
];
export const compter = (id: string, f?: Record<string, any>) => id === "hiragana" || id === "katakana" ? Object.keys(f ?? {}).filter((c) => c.startsWith("k_") && f![c]).length : (f?.n as number) ?? 0;
