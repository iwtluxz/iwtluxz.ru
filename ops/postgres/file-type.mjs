export function sniffType(bytes, kind) {
    const ascii = (start, end) => String.fromCharCode(...bytes.slice(start, end));
    if (kind === "customFont") {
      if (bytes.length < 12) return "";
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const signature = ascii(0, 4);
      if (["wOFF", "wOF2"].includes(signature)) {
        const minimum = signature === "wOFF" ? 44 : 48;
        if (bytes.length < minimum || view.getUint32(8) !== bytes.length || !view.getUint16(12)) return "";
        if (view.getUint32(16) > 32 * 1024 * 1024) return "";
        if (signature === "wOFF") {
          const count = view.getUint16(12);
          if (44 + count * 20 > bytes.length) return "";
          for (let index = 0; index < count; index += 1) {
            const offset = view.getUint32(44 + index * 20 + 4);
            const length = view.getUint32(44 + index * 20 + 8);
            if (offset < 44 + count * 20 || offset + length > bytes.length) return "";
          }
          return "font/woff";
        }
        return view.getUint32(20) > 0 && view.getUint32(20) <= bytes.length - 48 ? "font/woff2" : "";
      }
      if (signature !== "OTTO" && view.getUint32(0) !== 0x00010000 && signature !== "true") return "";
      const count = view.getUint16(4);
      if (!count || 12 + count * 16 > bytes.length) return "";
      for (let index = 0; index < count; index += 1) {
        const offset = view.getUint32(12 + index * 16 + 8);
        const length = view.getUint32(12 + index * 16 + 12);
        if (offset < 12 + count * 16 || offset + length > bytes.length) return "";
      }
      return signature === "OTTO" ? "font/otf" : "font/ttf";
    }
    if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return "image/png";
    if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
    if (["GIF87a", "GIF89a"].includes(ascii(0, 6))) return "image/gif";
    if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
    if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "audio/wav";
    if (ascii(0, 4) === "OggS") return "audio/ogg";
    if (ascii(0, 3) === "ID3" || (bytes.length > 1 && bytes[0] === 255 && (bytes[1] & 224) === 224)) return "audio/mpeg";
    if (ascii(4, 8) === "ftyp") return kind === "music" ? "audio/mp4" : "video/mp4";
    if ([26, 69, 223, 163].every((byte, index) => bytes[index] === byte)) return kind === "music" ? "audio/webm" : "video/webm";
    return "";
  }
