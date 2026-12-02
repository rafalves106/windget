# Windget

Widget de pomodoro para Windows, preso no topo da tela como um notch. Divide o tempo do dia em tarefas, com foco e descanso dentro de cada uma, e pausa o plano na hora do almoço.

## Recursos

- **Pill recolhido** no topo da tela, com o plano do dia em segmentos (um por tarefa). Expande ao passar o mouse.
- **Tarefas com percentual do tempo total**, foco antes de cada descanso e duração do descanso.
- **Aviso de próxima tarefa**: ao terminar uma tarefa, o widget muda de cor e ícone e informa qual iniciar.
- **Posição livre no topo**: arraste a pílula para qualquer ponto do topo da tela, inclusive para outro monitor. O widget sempre encaixa inteiro em um único monitor (nunca fica entre dois) e lembra a posição. Menu da bandeja → "Centralizar no monitor principal" volta ao padrão.
- **Almoço** com horário padrão e ajuste só para o dia (adiantar, atrasar, encurtar, estender). O ajuste não afeta o dia seguinte.
- **Agendas recorrentes** (ex.: daily) com nome, horário e duração, repetindo toda semana, a cada 2 ou 3 semanas (nos dias marcados) ou mensalmente (mesmo dia do mês). Não têm foco: no horário o plano pausa e avisa, e retoma ao fim (ou ao encerrar a agenda manualmente). O editor mostra as próximas datas para conferir a regra.
- **Tela enxuta e sem rolagem**: a Home mostra só tempo, plano do dia e o botão principal; uma linha "Próximo" abre o painel **Hoje** (agora + próximos compromissos, 3 por página). O editor tem abas (Tarefas, Agendas, Janela) e abre cada tarefa/agenda numa subtela; listas longas viram páginas (bolinhas), nunca rolagem.
- **Só na bandeja do sistema**: não aparece na barra de tarefas. O ícone do app fica na bandeja (perto do relógio) e muda conforme o estado. Clique para mostrar/ocultar; clique com o botão direito para manter no topo ou sair. No Windows 11, ícones novos ficam na área oculta (seta `^`): arraste para fora dela para deixá-lo sempre visível.

## Rodar em desenvolvimento

```bash
npm install
npm start
```

## Testes

```bash
npm test
```

## Gerar o instalador (Windows)

```bash
npm run dist
```

O instalador sai em `dist/Windget-<versão>.exe`. Para iniciar com o Windows, coloque um atalho do `Windget.exe` instalado em `shell:startup`.

## Dependências

Apenas de desenvolvimento, com versões fixas (`electron` e `electron-builder`) e `package-lock.json` versionado. Verifique vulnerabilidades com `npm audit`.

## Variável de ambiente (apenas para testes)

- `WINDGET_SPEED`: multiplica a velocidade do relógio (ex.: `WINDGET_SPEED=60 npm start`).

## Licença

MIT
