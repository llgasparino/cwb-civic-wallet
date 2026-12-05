# CWB Civic Wallet

Protótipo demonstrativo de uma carteira cívica para Apple Wallet. A interface oferece
pré-visualização frente/verso, tema claro/escuro e geração de um arquivo `.pkpass`
por uma função serverless da Vercel. O passe é montado e assinado em memória; os
dados enviados pelo formulário não são persistidos.

> **Aviso:** este projeto não é um serviço oficial do Hemepar nem de qualquer órgão
> público. O passe gerado é apenas uma demonstração e não comprova identidade,
> atendimento ou condição de saúde. Não use dados médicos ou informações reais de
> cidadãos neste protótipo.

## Requisitos

- Node.js 20 ou mais recente
- Conta Apple Developer e certificados válidos de Pass Type ID para assinar passes
- Vercel CLI para executar localmente (`npm run dev`)

## Desenvolvimento local

```sh
npm install
npm run assets:generate
cp .env.example .env
# Preencha as variáveis de assinatura descritas abaixo.
vercel login
vercel link
npm run dev
```

O comando de geração cria os PNGs de placeholder em `passes/hemepar.pass/`.
O site local fica disponível pelo endereço apresentado pelo Vercel CLI.
`npm run typecheck` verifica os tipos da função serverless.

## Certificados Apple

Configure as variáveis abaixo no `.env` local e no painel da Vercel. Os certificados
e a chave privada devem ser codificados em Base64, sem serem adicionados ao Git:

| Variável | Conteúdo |
| --- | --- |
| `PASS_SIGNER_CERT_BASE64` | Certificado Pass Type ID (PEM) em Base64 |
| `PASS_SIGNER_KEY_BASE64` | Chave privada do certificado (PEM) em Base64 |
| `PASS_SIGNER_KEY_PASSPHRASE` | Senha da chave privada |
| `PASS_WWDR_CERT_BASE64` | Certificado intermediário Apple WWDR (PEM) em Base64 |
| `PASS_TYPE_IDENTIFIER` | Pass Type ID correspondente ao certificado |
| `APPLE_TEAM_IDENTIFIER` | Team ID da conta Apple Developer |

Para converter os arquivos PEM localmente, use `base64 -w 0 caminho/arquivo.pem`
em Linux ou `base64 < caminho/arquivo.pem` em macOS. Nunca publique a chave, sua
senha ou os valores preenchidos no `.env`.

O `passTypeIdentifier` e o `teamIdentifier` no `pass.json` são valores de exemplo;
a função sobrescreve esses campos com as variáveis de ambiente. Substitua também
o nome e os elementos visuais de demonstração antes de qualquer uso autorizado.

## Estrutura

```text
api/generate-pass.ts                   Função Vercel que valida, monta e assina o passe
passes/hemepar.pass/                   Modelo estático Apple Wallet
public/index.html                      Formulário e preview interativo
public/styles.css                      Layout responsivo, flip 3D e temas
public/app.js                          Preview em tempo real e download do passe
scripts/generate-placeholder-assets.mjs Geração local dos PNGs de placeholder
```

## Endpoint

`POST /api/generate-pass` recebe JSON com `fullName` (obrigatório), `cardNumber`,
`unit` e `expiresAt` (opcionais). Retorna um arquivo `application/vnd.apple.pkpass`.
Sem os certificados configurados, responde `503`; campos inválidos recebem `400`.

O endpoint não salva dados do formulário. O nome pode aparecer no próprio arquivo
Wallet baixado pelo usuário, portanto use apenas valores fictícios para testar.