import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { PKPass } from "passkit-generator";

type PassRequest = {
  fullName?: unknown;
  cardNumber?: unknown;
  unit?: unknown;
  expiresAt?: unknown;
};

function requiredEnvironment(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function certificateFromBase64(name: string): Buffer {
  const encoded = requiredEnvironment(name);
  const normalized = encoded.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
    throw new Error(`Environment variable ${name} must contain a base64-encoded certificate`);
  }
  return Buffer.from(normalized, "base64");
}

function field(value: unknown, label: string, maximumLength: number): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maximumLength) {
    throw new Error(`${label} must be ${maximumLength} characters or fewer`);
  }
  return trimmed;
}

function optionalField(value: unknown, label: string, maximumLength: number): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return field(value, label, maximumLength);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be processed";
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  let fullName: string;
  let cardNumber: string | undefined;
  let unit: string | undefined;
  let expiresAt: string | undefined;
  try {
    const body = req.body as PassRequest;
    fullName = field(body?.fullName, "Nome", 80);
    cardNumber = optionalField(body?.cardNumber, "Número do cartão", 40);
    unit = optionalField(body?.unit, "Unidade", 60);
    expiresAt = optionalField(body?.expiresAt, "Validade", 30);
  } catch (error) {
    res.status(400).json({ error: errorMessage(error) });
    return;
  }

  let buffer: Buffer;
  try {
    const model = join(process.cwd(), "passes", "hemepar.pass");
    const [signerCert, signerKey, wwdr] = await Promise.all([
      Promise.resolve(certificateFromBase64("PASS_SIGNER_CERT_BASE64")),
      Promise.resolve(certificateFromBase64("PASS_SIGNER_KEY_BASE64")),
      Promise.resolve(certificateFromBase64("PASS_WWDR_CERT_BASE64")),
    ]);
    const pass = await PKPass.from(
      {
        model,
        certificates: {
          signerCert,
          signerKey,
          signerKeyPassphrase: requiredEnvironment("PASS_SIGNER_KEY_PASSPHRASE"),
          wwdr,
        },
      },
      {
        passTypeIdentifier: requiredEnvironment("PASS_TYPE_IDENTIFIER"),
        teamIdentifier: requiredEnvironment("APPLE_TEAM_IDENTIFIER"),
        organizationName: "CWB Civic Wallet (demo)",
        description: "Passe demonstrativo para Apple Wallet",
        serialNumber: randomUUID(),
      },
    );

    pass.primaryFields.push({ key: "cardholder", label: "TITULAR", value: fullName });
    if (cardNumber) pass.secondaryFields.push({ key: "number", label: "CARTÃO", value: cardNumber });
    if (unit) pass.auxiliaryFields.push({ key: "unit", label: "UNIDADE", value: unit });
    if (expiresAt) pass.backFields.push({ key: "expiry", label: "VALIDADE", value: expiresAt });
    pass.backFields.push({
      key: "notice",
      label: "AVISO",
      value: "Demonstração de carteira digital. Não é documento oficial nem comprova atendimento ou condição de saúde.",
    });

    buffer = await pass.getAsBuffer();
  } catch (error) {
    console.error("Apple Wallet pass generation failed:", error);
    const message = errorMessage(error);
    const isConfigurationError =
      message.startsWith("Missing required environment variable:") ||
      message.startsWith("Environment variable ");
    res.status(isConfigurationError ? 503 : 500).json({
      error: isConfigurationError
        ? "A assinatura do passe ainda não está configurada no servidor."
        : "Não foi possível gerar o passe.",
    });
    return;
  }

  const filename = `cwb-civic-wallet-${Date.now()}.pkpass`;
  res.setHeader("Content-Type", "application/vnd.apple.pkpass");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(buffer);
}
