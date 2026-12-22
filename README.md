<div align="center">
  <img src="assets/icon.svg" width="64" height="64" alt="Ícone do projeto acordes" />
  <h1>acordes</h1>
  <p>
    Braço de violão interativo em afinação padrão (até a 5ª casa) que reconhece acordes em tempo real — de tríades simples a voicings como <code>G9/B</code>, <code>Dm7(11)</code> quartal, <code>Ealt</code> e <code>A/G</code>.
  </p>
  <p>
    <sub>Bun · Vite · SolidJS · Tailwind CSS v4 · Motion · Web Audio API</sub>
  </p>
</div>

<br />

## Preview

> As imagens abaixo se adaptam automaticamente ao tema claro ou escuro do GitHub.

<table>
  <thead>
    <tr>
      <th width="72%">Desktop</th>
      <th width="28%">Mobile</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center" valign="middle">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-desktop-dark.png" />
          <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-desktop-light.png" />
          <img src="assets/screenshot-desktop-light.png" alt="Interface desktop do acordes mostrando o acorde G9/B" />
        </picture>
      </td>
      <td align="center" valign="middle">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-mobile-dark.png" />
          <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-mobile-light.png" />
          <img src="assets/screenshot-mobile-light.png" alt="Interface mobile do acordes mostrando o acorde G9/B" />
        </picture>
      </td>
    </tr>
  </tbody>
</table>

## Funcionalidades

- **Reconhecimento harmônico em tempo real** — analisa o voicing montado no braço (inversões, baixos alternativos, acordes alterados, voicings quartais, notas isoladas e intervalos) com soletração enarmônica coerente.
- **Síntese de áudio integrada** — gera o som das cordas localmente com síntese Karplus–Strong via Web Audio API, permitindo **tocar** ou **arpejar** o acorde enquanto as cordas vibram em ondas estacionárias com harmônicos.
- **Notas ou graus** — alterne os marcadores do braço entre o nome das notas (`B`, `F`, `A`, `D`, `G`) e suas funções/intervalos (`3`, `♭7`, `9`, `5`, `1`), com destaque visual para a tônica. A ponta de cada corda mostra sempre a outra informação.
- **Exportação como imagem (PNG)** — gera um diagrama vertical pronto para compartilhar ou colar em cifras; copia direto para a área de transferência (ou faz download automático quando o navegador não suporta clipboard de imagem).
- **Compartilhamento direto por URL** — sincroniza o acorde montado na query string em formato de tablatura (ex.: `?v=x23233` para `G9/B`) com botão que abre o compartilhamento do sistema (ou copia o link, quando o navegador não oferece esse recurso).
- **PWA 100% offline** — instalável no desktop e mobile, com Service Worker (Workbox) e fontes Geist empacotadas localmente para funcionar sem conexão.
- **Tema claro e escuro** — acompanha automaticamente a preferência do sistema operacional com alternância manual persistida no navegador.
- **Proporção real das casas** — o espaçamento entre trastes segue a razão acústica $2^{-1/12}$ de um braço real.

## Atalhos de teclado

| Tecla | Ação |
| :--- | :--- |
| <kbd>Espaço</kbd> | Toca o acorde atual |
| <kbd>Esc</kbd> ou <kbd>Backspace</kbd> | Limpa o braço |
| <kbd>C</kbd> | Copia (ou baixa) o diagrama do acorde em PNG |
| <kbd>L</kbd> | Compartilha o link do acorde atual (ou o copia, sem suporte do navegador) |
| <kbd>N</kbd> | Alterna a exibição entre notas e graus |

## Como executar

Pré-requisito: [Bun](https://bun.sh/) instalado.

```sh
# Instalar dependências
bun install

# Rodar servidor de desenvolvimento (http://localhost:5173)
bun run dev
```

### Outros comandos

```sh
bun test           # Executa os testes do motor de reconhecimento de acordes
bun run typecheck  # Verifica tipos com TypeScript
bun run build      # Gera o build de produção em dist/
bun run preview    # Pré-visualiza o build de produção
```

## Estrutura do projeto

```text
src/
├── App.tsx                  # Estado principal, atalhos, tema e controles
├── theory.ts                # Motor de análise harmônica e soletração de acordes
├── theory.test.ts           # Testes unitários do motor de acordes
├── audio.ts                 # Síntese de corda dedilhada (Karplus–Strong)
├── chordImage.ts            # Renderização do diagrama de acorde em PNG (Canvas)
├── urlState.ts              # Serialização do acorde na URL (?v=x23233)
├── stringWave.ts            # Onda estacionária das cordas (soma de harmônicos)
├── popover.ts               # Abertura e fechamento do menu (toque fora, Esc)
├── fx.ts                    # Helpers de animação e formatação de acidentes (♯/♭)
└── components/
    ├── Fretboard.tsx        # Braço interativo com trastes proporcionais e vibração
    └── ChordDisplay.tsx     # Exibição animada da cifra, legenda e notas
```
