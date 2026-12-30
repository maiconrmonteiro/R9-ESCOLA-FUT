import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { titleCase } from "@/lib/utils";

type CardInput = {
  athleteName: string;
  age?: number | null;
  message: string;
};

type LoadedAssets = {
  bg: string;
  rs9: string;
  maizum: string;
  barlowExtraBold: Buffer;
  barlowBlackItalic: Buffer;
  poppinsSemiBold: Buffer;
  poppinsExtraBold: Buffer;
};

let cachedAssets: Promise<LoadedAssets> | null = null;

function loadAssets() {
  if (!cachedAssets) {
    const pub = (file: string) => path.join(process.cwd(), "public", file);
    const font = (file: string) => path.join(process.cwd(), "lib", "whatsapp", "fonts", file);

    cachedAssets = Promise.all([
      readFile(pub("aniversario-bg.jpg")),
      readFile(pub("logo-rs9.png")),
      readFile(pub("maizum-oficial.png")),
      readFile(font("BarlowCondensed-ExtraBold.ttf")),
      readFile(font("BarlowCondensed-BlackItalic.ttf")),
      readFile(font("Poppins-SemiBold.ttf")),
      readFile(font("Poppins-ExtraBold.ttf")),
    ]).then(([bgBuf, rs9Buf, maizumBuf, barlowExtraBold, barlowBlackItalic, poppinsSemiBold, poppinsExtraBold]) => ({
      bg: `data:image/jpeg;base64,${bgBuf.toString("base64")}`,
      rs9: `data:image/png;base64,${rs9Buf.toString("base64")}`,
      maizum: `data:image/png;base64,${maizumBuf.toString("base64")}`,
      barlowExtraBold,
      barlowBlackItalic,
      poppinsSemiBold,
      poppinsExtraBold,
    }));
  }
  return cachedAssets;
}

function nameFontSize(name: string) {
  if (name.length <= 12) return 104;
  if (name.length <= 20) return 88;
  if (name.length <= 28) return 72;
  return 56;
}

const FONTS = (assets: LoadedAssets) => [
  { name: "BarlowCondensed", data: assets.barlowExtraBold, weight: 800 as const, style: "normal" as const },
  { name: "BarlowCondensed", data: assets.barlowBlackItalic, weight: 900 as const, style: "italic" as const },
  { name: "Poppins", data: assets.poppinsSemiBold, weight: 600 as const, style: "normal" as const },
  { name: "Poppins", data: assets.poppinsExtraBold, weight: 800 as const, style: "normal" as const },
];

export async function renderBirthdayCardResponse({ athleteName, age, message }: CardInput) {
  const assets = await loadAssets();
  const formattedName = titleCase(athleteName).toUpperCase();
  const showAge = typeof age === "number" && age > 0 && age < 120;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          flexDirection: "column",
          padding: "52px 60px 48px",
          fontFamily: "Poppins",
          color: "#ffffff",
          overflow: "hidden",
          backgroundColor: "#03231c",
        }}
      >
        {/* Fundo de estádio com leitura mais escura embaixo, para a folha branca respirar */}
        <img src={assets.bg} alt="" width={1080} height={1080} style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1080 }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1080, background: "linear-gradient(180deg, rgba(3,30,24,0.66) 0%, rgba(3,30,24,0.22) 46%, rgba(3,30,24,0.55) 100%)" }} />

        {/* Idade gigante vazada atrás da folha, como número de camisa */}
        {showAge && (
          <div
            style={{
              position: "absolute",
              right: 18,
              top: 392,
              display: "flex",
              fontFamily: "BarlowCondensed",
              fontStyle: "italic",
              fontWeight: 900,
              fontSize: 330,
              lineHeight: 1,
              color: "rgba(255, 215, 103, 0.23)",
            }}
          >
            {age}
          </div>
        )}

        {/* Barra superior: marca à esquerda, selo do dia à direita */}
        <div style={{ display: "flex", position: "relative", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <img src={assets.rs9} alt="" width={60} height={60} style={{ display: "flex", borderRadius: 999 }} />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 11, letterSpacing: "0.24em", color: "#ffd767" }}>ESCOLA DE FUTEBOL</span>
              <span style={{ fontFamily: "BarlowCondensed", fontStyle: "italic", fontWeight: 900, fontSize: 34, lineHeight: 1, color: "#ffffff", marginTop: 2 }}>RS9</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", padding: "10px 18px", borderRadius: 999, background: "#f5c242", color: "#052e27", fontFamily: "Poppins", fontWeight: 800, fontSize: 12, letterSpacing: "0.18em", boxShadow: "0 10px 24px rgba(0,0,0,0.35)" }}>
            DIA ESPECIAL
          </div>
        </div>

        {/* Título editorial, alinhado à esquerda */}
        <div style={{ display: "flex", position: "relative", flexDirection: "column", marginTop: 58 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 42, height: 3, borderRadius: 999, background: "#f5c242" }} />
            <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 13, letterSpacing: "0.3em", color: "#ffd767" }}>CELEBRAÇÃO RS9</span>
          </div>
          <span style={{ fontFamily: "BarlowCondensed", fontStyle: "italic", fontWeight: 900, fontSize: 66, lineHeight: 1, letterSpacing: "0.06em", color: "#ffffff", marginTop: 18, textShadow: "0 8px 24px rgba(0,0,0,0.6)" }}>FELIZ</span>
          <span style={{ fontFamily: "BarlowCondensed", fontStyle: "italic", fontWeight: 900, fontSize: 138, lineHeight: 0.95, color: "#ffd767", textShadow: "0 14px 36px rgba(0,0,0,0.65)" }}>ANIVERSÁRIO!</span>
        </div>

        {/* Nome do atleta em destaque */}
        <div style={{ display: "flex", position: "relative", flexDirection: "column", marginTop: 44 }}>
          <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 13, letterSpacing: "0.3em", color: "#cfe6dc" }}>PARABÉNS,</span>
          <span style={{ fontFamily: "BarlowCondensed", fontWeight: 800, fontSize: nameFontSize(formattedName), lineHeight: 1.02, letterSpacing: "0.02em", color: "#ffffff", maxWidth: 880, marginTop: 8, textShadow: "0 10px 28px rgba(0,0,0,0.7)" }}>{formattedName}</span>
          <div style={{ width: 88, height: 6, borderRadius: 999, background: "#f5c242", marginTop: 18 }} />
        </div>

        {/* Base sobre o fundo: mensagem + idade + parceria, sem cartão branco */}
        <div
          style={{
            display: "flex",
            position: "relative",
            flexDirection: "column",
            width: "100%",
            marginTop: "auto",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            {showAge && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: 142, height: 142, flexShrink: 0, borderRadius: 999, background: "linear-gradient(150deg, #ffe08a 0%, #f5c242 55%, #dfa81c 100%)", border: "3px solid rgba(255,240,179,0.9)", boxShadow: "0 18px 38px rgba(0,0,0,0.5)" }}>
                <span style={{ fontFamily: "BarlowCondensed", fontStyle: "italic", fontWeight: 900, fontSize: 68, lineHeight: 0.95, color: "#052e27" }}>{age}</span>
                <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 16, letterSpacing: "0.3em", color: "#052e27", marginLeft: 5 }}>ANOS</span>
              </div>
            )}
            <span style={{ display: "flex", fontFamily: "Poppins", fontWeight: 600, fontSize: 24, lineHeight: 1.55, color: "#ffffff", maxWidth: 740, textShadow: "0 4px 18px rgba(0,0,0,0.8)" }}>{message}</span>
          </div>

          <div style={{ width: "100%", height: 1, background: "rgba(245,194,66,0.35)", marginTop: 40 }} />

          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", marginTop: 22 }}>
            <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 15, letterSpacing: "0.26em", color: "#ffd767", textShadow: "0 3px 10px rgba(0,0,0,0.8)" }}>EM PARCERIA COM</span>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", marginTop: 16 }}>
              <div style={{ display: "flex", alignItems: "center", padding: "12px 22px", borderRadius: 18, background: "#ffffff", boxShadow: "0 14px 30px rgba(0,0,0,0.4)" }}>
                <img src={assets.maizum} alt="Maizum Alimentos Congelados" width={196} height={96} style={{ display: "flex" }} />
              </div>
              <div style={{ width: 1, height: 64, background: "rgba(245,194,66,0.45)", marginLeft: 30, marginRight: 30 }} />
              <img src={assets.rs9} alt="Escola de Futebol RS9" width={76} height={76} style={{ display: "flex", borderRadius: 999 }} />
              <div style={{ display: "flex", flexDirection: "column", marginLeft: 13 }}>
                <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 13, letterSpacing: "0.2em", color: "#ffd767" }}>ESCOLA DE FUTEBOL</span>
                <span style={{ fontFamily: "BarlowCondensed", fontStyle: "italic", fontWeight: 900, fontSize: 42, lineHeight: 1, color: "#ffffff", marginTop: 3 }}>RS9</span>
              </div>
            </div>
            <span style={{ fontFamily: "Poppins", fontWeight: 600, fontSize: 16, color: "#d7e8e1", marginTop: 14, textShadow: "0 3px 10px rgba(0,0,0,0.8)" }}>Formando atletas, transformando histórias.</span>
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1080, fonts: FONTS(assets) }
  );
}

export async function renderBirthdayCardBase64(input: CardInput): Promise<string> {
  const response = await renderBirthdayCardResponse(input);
  const arrayBuffer = await response.arrayBuffer();
  return `data:image/png;base64,${Buffer.from(arrayBuffer).toString("base64")}`;
}

export async function renderPartnershipBannerResponse() {
  const assets = await loadAssets();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          flexDirection: "row",
          alignItems: "center",
          padding: "40px 48px",
          fontFamily: "Poppins",
          color: "#ffffff",
          overflow: "hidden",
          background: "linear-gradient(120deg, #052e27 0%, #063d32 58%, #0a5241 100%)",
        }}
      >
        <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 10, background: "#f5c242" }} />

        {/* Texto à esquerda */}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 38, height: 3, borderRadius: 999, background: "#f5c242" }} />
            <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 12, letterSpacing: "0.28em", color: "#ffd767" }}>CELEBRAÇÃO RS9</span>
          </div>
          <span style={{ fontFamily: "BarlowCondensed", fontStyle: "italic", fontWeight: 900, fontSize: 62, lineHeight: 1, color: "#ffffff", marginTop: 16 }}>FELIZ SEMANA DE</span>
          <span style={{ fontFamily: "BarlowCondensed", fontStyle: "italic", fontWeight: 900, fontSize: 62, lineHeight: 1, color: "#ffd767" }}>ANIVERSÁRIO!</span>
          <span style={{ fontFamily: "Poppins", fontWeight: 600, fontSize: 15, lineHeight: 1.5, color: "#cfe6dc", marginTop: 14, maxWidth: 470 }}>Uma parceria da Escola RS9 com a Maizum para comemorar com a família.</span>
        </div>

        {/* Logos à direita, direto sobre o fundo */}
        <div style={{ display: "flex", position: "relative", flexDirection: "column", alignItems: "center", width: 420 }}>
          <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 13, letterSpacing: "0.26em", color: "#ffd767" }}>EM PARCERIA COM</span>
          <div style={{ display: "flex", alignItems: "center", padding: "12px 22px", borderRadius: 18, background: "#ffffff", boxShadow: "0 14px 30px rgba(0,0,0,0.4)", marginTop: 14 }}>
            <img src={assets.maizum} alt="Maizum Alimentos Congelados" width={216} height={105} style={{ display: "flex" }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 18 }}>
            <img src={assets.rs9} alt="Escola de Futebol RS9" width={62} height={62} style={{ display: "flex", borderRadius: 999 }} />
            <div style={{ display: "flex", flexDirection: "column", marginLeft: 12 }}>
              <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 11, letterSpacing: "0.2em", color: "#ffd767" }}>ESCOLA DE FUTEBOL</span>
              <span style={{ fontFamily: "BarlowCondensed", fontStyle: "italic", fontWeight: 900, fontSize: 34, lineHeight: 1, color: "#ffffff", marginTop: 2 }}>RS9</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 440, fonts: FONTS(assets) }
  );
}

export async function renderPartnershipBannerBase64(): Promise<string> {
  const response = await renderPartnershipBannerResponse();
  const arrayBuffer = await response.arrayBuffer();
  return `data:image/png;base64,${Buffer.from(arrayBuffer).toString("base64")}`;
}
