import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { titleCase } from "@/lib/utils";
import { getBirthdayCardMessage } from "@/lib/whatsapp/birthdays";

type CardInput = {
  athleteName: string;
  age?: number | null;
  variantIndex?: number;
};

let cachedLogos: Promise<{ rs9: string; maizum: string }> | null = null;

function loadLogos() {
  if (!cachedLogos) {
    cachedLogos = Promise.all([
      readFile(path.join(process.cwd(), "public", "logo-rs9.png")),
      readFile(path.join(process.cwd(), "public", "maizum-oficial.png")),
    ]).then(([rs9Buf, maizumBuf]) => ({
      rs9: `data:image/png;base64,${rs9Buf.toString("base64")}`,
      maizum: `data:image/png;base64,${maizumBuf.toString("base64")}`,
    }));
  }
  return cachedLogos;
}

function nameFontSize(name: string) {
  if (name.length <= 16) return 66;
  if (name.length <= 24) return 56;
  if (name.length <= 34) return 46;
  return 38;
}

export async function renderBirthdayCardResponse({
  athleteName,
  age,
  variantIndex = 0,
}: CardInput) {
  const { rs9, maizum } = await loadLogos();
  const formattedName = titleCase(athleteName);
  const message = getBirthdayCardMessage(variantIndex);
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
          background: "linear-gradient(145deg, #031e19 0%, #052e27 45%, #0b4f40 100%)",
          padding: 46,
          fontFamily: "sans-serif",
          color: "#ffffff",
          overflow: "hidden",
        }}
      >
        {/* Brilho dourado superior direito */}
        <div
          style={{
            position: "absolute",
            top: -150,
            right: -130,
            width: 520,
            height: 520,
            borderRadius: 999,
            background: "radial-gradient(circle, rgba(245, 194, 66, 0.28) 0%, rgba(245, 194, 66, 0) 70%)",
          }}
        />
        {/* Brilho esmeralda inferior esquerdo */}
        <div
          style={{
            position: "absolute",
            bottom: -160,
            left: -140,
            width: 500,
            height: 500,
            borderRadius: 999,
            background: "radial-gradient(circle, rgba(18, 128, 99, 0.32) 0%, rgba(18, 128, 99, 0) 70%)",
          }}
        />
        {/* Anel decorativo de campo */}
        <div
          style={{
            position: "absolute",
            top: -210,
            left: 260,
            width: 560,
            height: 560,
            borderRadius: 999,
            border: "2px solid rgba(245, 194, 66, 0.14)",
          }}
        />

        {/* Moldura dourada interna */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            height: "100%",
            borderRadius: 34,
            border: "2px solid rgba(245, 194, 66, 0.42)",
            background: "rgba(3, 30, 25, 0.44)",
            padding: "46px 56px 40px",
            position: "relative",
          }}
        >
          {/* Topo */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "9px 24px",
                borderRadius: 999,
                background: "rgba(245, 194, 66, 0.16)",
                border: "1.5px solid rgba(245, 194, 66, 0.65)",
                color: "#ffd767",
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: "0.18em",
              }}
            >
              <span>★</span>
              <span>DIA DE COMEMORAR</span>
              <span>★</span>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 64,
                fontWeight: 900,
                letterSpacing: "-0.02em",
                color: "#f5c242",
                lineHeight: 1.05,
                textAlign: "center",
              }}
            >
              FELIZ ANIVERSÁRIO!
            </div>
          </div>

          {/* Centro: Nome do aluno, idade e mensagem */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: "100%",
              gap: 20,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                textAlign: "center",
                fontSize: nameFontSize(formattedName),
                fontWeight: 800,
                color: "#ffffff",
                lineHeight: 1.12,
                maxWidth: 840,
              }}
            >
              {formattedName}
            </div>

            {showAge && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "10px 30px",
                  borderRadius: 999,
                  background: "linear-gradient(135deg, #f5c242 0%, #ffd767 100%)",
                  color: "#052e27",
                  fontSize: 28,
                  fontWeight: 900,
                  letterSpacing: "0.06em",
                }}
              >
                {`${age} ANOS`}
              </div>
            )}

            <div
              style={{
                width: 96,
                height: 4,
                borderRadius: 999,
                background: "#f5c242",
                marginTop: 4,
              }}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                textAlign: "center",
                fontSize: 28,
                lineHeight: 1.48,
                color: "#e2eeea",
                maxWidth: 790,
                fontWeight: 500,
              }}
            >
              {message}
            </div>
          </div>

          {/* Rodapé: Parceria Maizum + RS9 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: "100%",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 16,
                fontWeight: 800,
                letterSpacing: "0.22em",
                color: "#ffd767",
              }}
            >
              UM OFERECIMENTO
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 36,
                width: "100%",
                maxWidth: 760,
                padding: "20px 40px",
                borderRadius: 26,
                background: "#ffffff",
                border: "2.5px solid #f5c242",
              }}
            >
              <img
                src={maizum}
                alt="Maizum Alimentos Congelados"
                width={236}
                height={115}
                style={{ display: "flex" }}
              />

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <div style={{ width: 2, height: 34, background: "#d6e2de" }} />
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    letterSpacing: "0.1em",
                    color: "#57706a",
                  }}
                >
                  PARCERIA
                </span>
                <div style={{ width: 2, height: 34, background: "#d6e2de" }} />
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <img
                  src={rs9}
                  alt="Escola de Futebol RS9"
                  width={114}
                  height={114}
                  style={{ display: "flex" }}
                />
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                  }}
                >
                  <span
                    style={{
                      fontSize: 22,
                      fontWeight: 900,
                      color: "#052e27",
                      lineHeight: 1.1,
                    }}
                  >
                    ESCOLA RS9
                  </span>
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#126953",
                      letterSpacing: "0.04em",
                    }}
                  >
                    Futebol & Formação
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1080,
    }
  );
}

export async function renderBirthdayCardBase64(input: CardInput): Promise<string> {
  const response = await renderBirthdayCardResponse(input);
  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  return `data:image/png;base64,${base64}`;
}
