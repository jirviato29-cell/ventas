const LADO_MAXIMO = 2000;
const CALIDAD_JPEG = 0.85;

/** Foto lista para subir: lado mayor máx 2000 px en JPEG (se lee bien una INE y pesa poco con datos móviles). */
export const comprimirFoto = (file: File): Promise<File> =>
  new Promise((resolve, reject) => {
    const origen = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(origen);
      reject(new Error("No se pudo leer la foto. Intenta con otra."));
    };
    img.onload = () => {
      URL.revokeObjectURL(origen);
      const factor = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * factor));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * factor));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("No se pudo procesar la foto."));
        return;
      }
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(new File([blob], `${file.name.replace(/\.[^.]*$/, "") || "foto"}.jpg`, { type: "image/jpeg" }))
            : reject(new Error("No se pudo procesar la foto.")),
        "image/jpeg",
        CALIDAD_JPEG,
      );
    };
    img.src = origen;
  });
