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
  if (name.length <= 14) return 86;
  if (name.length <= 22) return 72;
  if (name.length <= 30) return 60;
  return 48;
}

export async function renderBirthdayCardResponse({
  athleteName,
  age,
  variantIndex = 0,
}: CardInput) {
  const assets = await loadAssets();
  const formattedName = titleCase(athleteName).toUpperCase();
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
          alignItems: "center",
          justifyContent: "space-between",
          padding: "46px 56px 40px",
          fontFamily: "Poppins",
          color: "#ffffff",
          overflow: "hidden",
          backgroundColor: "#04241d",
        }}
      >
        {/* Fundo artístico de estádio RS9 */}
        <img
          src={assets.bg}
          alt=""
          width={1080}
          height={1080}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1080,
            height: 1080,
          }}
        />

        {/* Vinheta leve apenas para dar contraste sem apagar os refletores e o gramado */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1080,
            height: 1080,
            background:
              "radial-gradient(circle at 50% 45%, rgba(2, 22, 17, 0.36) 0%, rgba(2, 20, 16, 0.18) 65%, rgba(2, 18, 14, 0.38) 100%)",
          }}
        />

        {/* Moldura esportiva fina dourada */}
        <div
          style={{
            position: "absolute",
            top: 24,
            left: 24,
            width: 1032,
            height: 1032,
            borderRadius: 30,
            border: "2px solid rgba(245, 194, 66, 0.34)",
          }}
        />

        {/* TOPO: Identidade RS9 + Título esportivo */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            position: "relative",
            width: "100%",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
            }}
          >
            <div style={{ width: 92, height: 2, background: "linear-gradient(90deg, rgba(245,194,66,0), #f5c242)" }} />
            <div
              style={{
                display: "flex",
                fontFamily: "Poppins",
                fontWeight: 800,
                fontSize: 16,
                letterSpacing: "0.24em",
                color: "#ffd767",
                textShadow: "0 2px 10px rgba(0,0,0,0.7)",
              }}
            >
              ESCOLA DE FUTEBOL RS9
            </div>
            <div style={{ width: 92, height: 2, background: "linear-gradient(90deg, #f5c242, rgba(245,194,66,0))" }} />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginTop: 6,
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: "BarlowCondensed",
                fontStyle: "italic",
                fontWeight: 900,
                fontSize: 54,
                letterSpacing: "0.16em",
                color: "#ffffff",
                lineHeight: 1,
                textShadow: "0 6px 20px rgba(0,0,0,0.65)",
              }}
            >
              FELIZ
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "BarlowCondensed",
                fontStyle: "italic",
                fontWeight: 900,
                fontSize: 122,
                letterSpacing: "0.02em",
                color: "#ffd767",
                lineHeight: 0.94,
                textShadow: "0 12px 32px rgba(0,0,0,0.72)",
              }}
            >
              ANIVERSÁRIO!
            </div>
          </div>
        </div>

        {/* CENTRO: Nome do Atleta + Faixa Dourada de Idade + Mensagem */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            position: "relative",
            width: "100%",
            gap: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              textAlign: "center",
              fontFamily: "BarlowCondensed",
              fontWeight: 800,
              fontSize: nameFontSize(formattedName),
              letterSpacing: "0.03em",
              color: "#ffffff",
              lineHeight: 1.04,
              maxWidth: 920,
              textShadow: "0 8px 26px rgba(0,0,0,0.72)",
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
                gap: 16,
                padding: "10px 38px",
                borderRadius: 14,
                background: "linear-gradient(135deg, #e5ab1d 0%, #ffd86b 50%, #f5c242 100%)",
                boxShadow: "0 12px 30px rgba(0,0,0,0.5)",
                border: "2px solid #fff0b3",
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24">
                <path
                  fill="#04241d"
                  d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"
                />
              </svg>
              <span
                style={{
                  fontFamily: "BarlowCondensed",
                  fontStyle: "italic",
                  fontWeight: 900,
                  fontSize: 42,
                  letterSpacing: "0.08em",
                  color: "#04241d",
                  lineHeight: 1,
                }}
              >
                {`${age} ANOS`}
              </span>
              <svg width="24" height="24" viewBox="0 0 24 24">
                <path
                  fill="#04241d"
                  d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"
                />
              </svg>
            </div>
          )}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: "100%",
              maxWidth: 860,
              marginTop: 6,
              padding: "24px 38px",
              borderRadius: 22,
              background: "rgba(3, 27, 21, 0.78)",
              border: "1.5px solid rgba(245, 194, 66, 0.42)",
              boxShadow: "0 14px 36px rgba(0,0,0,0.4)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                textAlign: "center",
                fontFamily: "Poppins",
                fontWeight: 600,
                fontSize: 23,
                lineHeight: 1.52,
                color: "#eff7f4",
              }}
            >
              {message}
            </div>
          </div>
        </div>

        {/* RODAPÉ: Parceria Maizum + Escola RS9 */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            position: "relative",
            width: "100%",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "Poppins",
              fontWeight: 800,
              fontSize: 15,
              letterSpacing: "0.28em",
              color: "#ffd767",
              textShadow: "0 3px 10px rgba(0,0,0,0.85)",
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
                gap: 30,
                width: "100%",
                maxWidth: 880,
                padding: "18px 34px",
                borderRadius: 24,
                background: "rgba(255, 255, 255, 0.98)",
                border: "3px solid #f5c242",
                boxShadow: "0 18px 44px rgba(0,0,0,0.58)",
              }}
            >
              <img
                src={assets.maizum}
                alt="Maizum Alimentos Congelados"
                width={238}
                height={116}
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
              <div style={{ width: 2, height: 32, background: "#d4e0dc" }} />
              <span
                style={{
                  fontFamily: "Poppins",
                  fontWeight: 800,
                  fontSize: 12,
                  letterSpacing: "0.14em",
                  color: "#4a665f",
                }}
              >
                PARCERIA
              </span>
              <div style={{ width: 2, height: 32, background: "#d4e0dc" }} />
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
                src={assets.rs9}
                alt="Escola de Futebol RS9"
                width={106}
                height={106}
                style={{ display: "flex" }}
              />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 3,
                }}
              >
                <span
                  style={{
                    fontFamily: "BarlowCondensed",
                    fontWeight: 800,
                    fontSize: 28,
                    letterSpacing: "0.02em",
                    color: "#052e27",
                    lineHeight: 1.05,
                  }}
                >
                  ESCOLA DE FUTEBOL RS9
                </span>
                <span
                  style={{
                    fontFamily: "Poppins",
                    fontWeight: 600,
                    fontSize: 13,
                    color: "#126953",
                    lineHeight: 1.35,
                  }}
                >
                  Formando atletas.
                </span>
                <span
                  style={{
                    fontFamily: "Poppins",
                    fontWeight: 600,
                    fontSize: 13,
                    color: "#126953",
                    lineHeight: 1.35,
                  }}
                >
                  Transformando histórias.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1080,
      fonts: [
        {
          name: "BarlowCondensed",
          data: assets.barlowExtraBold,
          weight: 800,
          style: "normal",
        },
        {
          name: "BarlowCondensed",
          data: assets.barlowBlackItalic,
          weight: 900,
          style: "italic",
        },
        {
          name: "Poppins",
          data: assets.poppinsSemiBold,
          weight: 600,
          style: "normal",
        },
        {
          name: "Poppins",
          data: assets.poppinsExtraBold,
          weight: 800,
          style: "normal",
        },
      ],
    }
  );
}

export async function renderBirthdayCardBase64(input: CardInput): Promise<string> {
  const response = await renderBirthdayCardResponse(input);
  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  return `data:image/png;base64,${base64}`;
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
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
          padding: "36px 56px",
          fontFamily: "Poppins",
          color: "#ffffff",
          overflow: "hidden",
          background: "linear-gradient(145deg, #031f19 0%, #052e27 52%, #094538 100%)",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -140,
            right: -80,
            width: 440,
            height: 440,
            borderRadius: 999,
            background: "radial-gradient(circle, rgba(245, 194, 66, 0.22) 0%, rgba(245, 194, 66, 0) 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -160,
            left: -80,
            width: 420,
            height: 420,
            borderRadius: 999,
            background: "radial-gradient(circle, rgba(18, 128, 99, 0.28) 0%, rgba(18, 128, 99, 0) 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 18,
            left: 18,
            width: 1164,
            height: 404,
            borderRadius: 26,
            border: "2px solid rgba(245, 194, 66, 0.36)",
          }}
        />

        <div
          style={{
            display: "flex",
            position: "relative",
            fontFamily: "Poppins",
            fontWeight: 800,
            fontSize: 18,
            letterSpacing: "0.3em",
            color: "#ffd767",
          }}
        >
          UM OFERECIMENTO
        </div>

        <div
          style={{
            display: "flex",
            position: "relative",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 40,
            width: "100%",
            maxWidth: 1060,
            padding: "24px 44px",
            borderRadius: 28,
            background: "#ffffff",
            border: "3.5px solid #f5c242",
            boxShadow: "0 18px 46px rgba(0,0,0,0.48)",
          }}
        >
          <img
            src={assets.maizum}
            alt="Maizum Alimentos Congelados"
            width={296}
            height={144}
            style={{ display: "flex" }}
          />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
            }}
          >
            <div style={{ width: 2, height: 42, background: "#d4e0dc" }} />
            <span
              style={{
                fontFamily: "Poppins",
                fontWeight: 800,
                fontSize: 14,
                letterSpacing: "0.16em",
                color: "#4a665f",
              }}
            >
              PARCERIA
            </span>
            <div style={{ width: 2, height: 42, background: "#d4e0dc" }} />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 18,
            }}
          >
            <img
              src={assets.rs9}
              alt="Escola de Futebol RS9"
              width={132}
              height={132}
              style={{ display: "flex" }}
            />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <span
                style={{
                  fontFamily: "BarlowCondensed",
                  fontWeight: 800,
                  fontSize: 36,
                  letterSpacing: "0.02em",
                  color: "#052e27",
                  lineHeight: 1.05,
                }}
              >
                ESCOLA DE FUTEBOL RS9
              </span>
              <span
                style={{
                  fontFamily: "Poppins",
                  fontWeight: 600,
                  fontSize: 16,
                  color: "#126953",
                  lineHeight: 1.35,
                }}
              >
                Formando atletas.
              </span>
              <span
                style={{
                  fontFamily: "Poppins",
                  fontWeight: 600,
                  fontSize: 16,
                  color: "#126953",
                  lineHeight: 1.35,
                }}
              >
                Transformando histórias.
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            position: "relative",
            alignItems: "center",
            gap: 14,
            fontFamily: "Poppins",
            fontWeight: 600,
            fontSize: 15,
            letterSpacing: "0.16em",
            color: "#d4e7e1",
          }}
        >
          <span>CUPOM RS9</span>
          <span style={{ color: "#ffd767" }}>•</span>
          <span>10% OFF EM SALGADOS CONGELADOS</span>
          <span style={{ color: "#ffd767" }}>•</span>
          <span style={{ color: "#ffd767" }}>WWW.CARDAPIOZUM.COM.BR</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 440,
      fonts: [
        {
          name: "BarlowCondensed",
          data: assets.barlowExtraBold,
          weight: 800,
          style: "normal",
        },
        {
          name: "Poppins",
          data: assets.poppinsSemiBold,
          weight: 600,
          style: "normal",
        },
        {
          name: "Poppins",
          data: assets.poppinsExtraBold,
          weight: 800,
          style: "normal",
        },
      ],
    }
  );
}

export async function renderPartnershipBannerBase64(): Promise<string> {
  const response = await renderPartnershipBannerResponse();
  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  return `data:image/png;base64,${base64}`;
}
