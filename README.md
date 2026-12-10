# Hub Fractal — app mobile (iOS / Android)

App em **React Native + Expo (SDK 58, Expo Router)** que consome a mesma API Go do Hub web.
Escopo inicial: **Início**, **Carteira de Clientes** (lista, filtros, detalhe e edição de cadastro)
e **Gestão de Carteira** (indicadores do `gestao-carteira-ranking`).

## Rodando

```bash
cd mobile
npm install
cp .env.example .env        # ajuste EXPO_PUBLIC_API_URL
npx expo start              # escaneie o QR com o app Expo Go (iOS/Android)
```

> No celular físico, `EXPO_PUBLIC_API_URL` precisa ser o **IP da sua máquina** na rede
> (ex.: `http://192.168.0.10:8080`) ou a URL pública da API — `localhost` não funciona no aparelho.
> O app chama a API Go **direto** (não passa pelo `/backend` do Next), e app nativo não sofre CORS.

Outros comandos: `npm run typecheck`, `npx expo-doctor`, `npx expo start --web` (pré-visualização no navegador).

## Estrutura

```
src/
  app/                     # rotas (Expo Router) — cada arquivo é uma tela
    _layout.tsx            # providers + guarda de rota (login x app)
    login.tsx
    (tabs)/                # Início · Carteira · Gestão · Perfil
    cliente/[cod].tsx      # detalhe + edição do cliente
  auth/AuthProvider.tsx    # sessão (SecureStore), logout em 401, login Microsoft
  hooks/useEscopo.tsx      # de quem são os dados (assessor / equipe / diretoria)
  lib/                     # api, sessão, formatação, regras de acesso portadas do web
  services/                # chamadas à API Go
  components/ui.tsx        # Card, Kpi, Chip, barras, etc.
docs/backend/              # patch opcional para login Microsoft no app
```

## Endpoints usados (todos já existem na API)

| Tela | Endpoint |
|---|---|
| Login | `POST /auth/login` |
| Início | `GET /api/v1/dashboard/gestao-carteira-ranking`, `/api/v1/aniversariantes`, `/api/v1/eventos` |
| Carteira | `GET /api/v1/positivadores/stream` (NDJSON), `PUT /api/v1/clientes/{cod}` |
| Gestão | `GET /api/v1/dashboard/gestao-carteira-ranking` (id, equipe ou todos=1; mes opcional), `/api/v1/assessores`, `/api/v1/assessores/diretoria` |

Autenticação: `Authorization: Bearer <token>` (o middleware Go já aceita). O token fica no
Keychain (iOS) / Keystore (Android) via `expo-secure-store`. Em qualquer 401 o app limpa a sessão
e volta para o login (equivale ao `session-expired-interceptor` do web).

## Regras de acesso

`src/lib/acesso.ts` replica as regras do Next (`getPapel`, `resolveAccessException`,
`resolveStreamFilters`, exceções da Mesa Digital 140/259 → 207 etc.). O backend continua sendo a
barreira real (middleware de escopo). **Se essas regras mudarem no web, atualize aqui também.**

## Login Microsoft

Hoje o app entra com e-mail e senha (login legado). Para o botão "Entrar com Microsoft", aplique o
patch em `docs/backend/LOGIN-MICROSOFT-MOBILE.md` e defina `EXPO_PUBLIC_MS_LOGIN=1`.

## Publicação nas lojas

Use EAS Build (não precisa de Xcode/Android Studio locais):

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform android   # APK para testes internos
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform ios|android
```

Identificadores definidos em `app.json`: `br.com.grupofractal.hub` (iOS e Android), scheme `hubfractal`.
Ícone e splash ainda são os padrão do Expo — troque `assets/icon.png` e os `android-icon-*.png`.

## Próximos passos sugeridos

- Ícone/splash com a marca Fractal.
- Grupos (familiar/econômico/múltiplas contas) e fluxo de aprovação do gerente.
- Exportar detalhamentos da Gestão (o web gera XLSX; no app, compartilhar via `expo-sharing`).
- Push notifications (ex.: cliente novo, grupo pendente de aprovação).
