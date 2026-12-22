// 🖼️ Shrinks a photo so it fits in a Firestore document (limit 1 MB).
// Max 1000px on the long side, JPEG; lowers quality until it is under ~600 KB.
export async function compressImage(file) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose a picture (JPG or PNG)");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Could not read this picture"));
      i.src = url;
    });
    const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const q of [0.7, 0.55, 0.4, 0.3]) {
      const data = canvas.toDataURL("image/jpeg", q);
      if (data.length < 600_000) return data;
    }
    throw new Error("Picture is too large, try a smaller one");
  } finally {
    URL.revokeObjectURL(url);
  }
}

// 👤 Profile photo: the middle of the picture, 320 × 320 (about 30 KB)
export async function compressPhoto(file) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose a picture (JPG or PNG)");
  const img = await createImageBitmap(file).catch(() => {
    throw new Error("Could not read this picture");
  });
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 320;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 320, 320);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}
