// Réduit une photo avant de l'enregistrer : elle suit ensuite la synchro et les sauvegardes comme le reste.
const COTE_MAX = 900;
const LONGUEUR_MAX = 90_000; // en caractères, soit environ 65 Ko
const QUALITES = [0.8, 0.65, 0.5, 0.35];

function dessiner(image: ImageBitmap, coteMax: number) {
  const echelle = Math.min(1, coteMax / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  const contexte = toile.getContext("2d")!;
  contexte.imageSmoothingQuality = "high";
  contexte.drawImage(image, 0, 0, toile.width, toile.height);
  return toile;
}

export async function reduirePhoto(fichier: Blob): Promise<string> {
  const image = await createImageBitmap(fichier);
  try {
    for (let cote = COTE_MAX; ; cote *= 0.75) {
      const toile = dessiner(image, cote);
      for (const qualite of QUALITES) {
        const resultat = toile.toDataURL("image/webp", qualite);
        if (resultat.length <= LONGUEUR_MAX) return resultat;
      }
    }
  } finally {
    image.close();
  }
}
