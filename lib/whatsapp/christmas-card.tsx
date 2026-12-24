import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export async function renderChristmasCard(firstName: string) {
  const [art, font] = await Promise.all([
    readFile(path.join(process.cwd(), "public/natal-rs9-2026.png")),
    readFile(path.join(process.cwd(), "lib/whatsapp/fonts/Poppins-ExtraBold.ttf")),
  ]);
  const name = firstName.trim().toLocaleUpperCase("pt-BR");
  return new ImageResponse(
    <div style={{ display: "flex", width: 800, height: 1120, position: "relative" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" width={800} height={1120} src={`data:image/png;base64,${art.toString("base64")}`} />
      <div style={{ position: "absolute", top: 790, left: 116, width: 568, height: 100, display: "flex",
        alignItems: "center", justifyContent: "center", fontFamily: "Poppins", color: "#063c29",
        fontSize: Math.min(72, 560 / Math.max(1, Array.from(name).length)) }}>{name}</div>
    </div>,
    { width: 800, height: 1120, fonts: [{ name: "Poppins", data: font }], headers: { "Cache-Control": "private, no-store" } }
  );
}
